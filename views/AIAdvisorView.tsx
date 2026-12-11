import { todayLocal } from '../utils/dates';

import React, { useState, useEffect, useRef, useMemo, useContext } from 'react';
import { GoogleGenAI, Type } from "@google/genai";
import { supabase, db } from '../lib/supabase';
import { AuthContext } from '../App';
import Modal from '../components/Modal';
import { FinancialGoal, Revenue, Expense, ProductionPayment, IncomeStream, TeamMember, Project, ProjectAllocation, OtherPayment, RecurringExpense } from '../types';
import { calculateRevenueDetails } from '../utils/calculations';
import { 
  Sparkles, 
  History, 
  PiggyBank, 
  Edit2, 
  Plus, 
  Trash2, 
  RefreshCw, 
  ArrowRight, 
  Bot, 
  Loader2, 
  ShieldCheck, 
  Wallet, 
  AlertCircle, 
  Save, 
  Landmark,
  Coins,
  X,
  Eye,
  Calendar
} from 'lucide-react';

const AIAdvisorView: React.FC = () => {
  const auth = useContext(AuthContext);
  const [goals, setGoals] = useState<FinancialGoal[]>([]);
  const [allRevenues, setAllRevenues] = useState<Revenue[]>([]);
  const [streams, setStreams] = useState<IncomeStream[]>([]);
  const [allExpenses, setAllExpenses] = useState<Expense[]>([]);
  const [allPayments, setAllPayments] = useState<ProductionPayment[]>([]);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [allocations, setAllocations] = useState<ProjectAllocation[]>([]);
  const [allOtherPayments, setAllOtherPayments] = useState<OtherPayment[]>([]);
  const [recurringExpenses, setRecurringExpenses] = useState<RecurringExpense[]>([]);
  const [links, setLinks] = useState<any[]>([]);
  
  const [globalInstructions, setGlobalInstructions] = useState(() => {
    return localStorage.getItem('taskronize_ai_directives') || "Do not suggest any spending if 'Account Balance' is negative. Prioritize debt clearance over all other goals. Treat money owed to partners as already spent.";
  });
  const [isSavingDirectives, setIsSavingDirectives] = useState(false);

  const [loading, setLoading] = useState(true);
  const [isTyping, setIsTyping] = useState(false);
  const [userInput, setUserInput] = useState('');
  const [chatHistory, setChatHistory] = useState<{role: 'user' | 'model', content: string, timestamp: string}[]>([]);
  
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [showManualModal, setShowManualModal] = useState(false);
  
  const [selectedGoal, setSelectedGoal] = useState<Partial<FinancialGoal>>({});
  const [manualContribution, setManualContribution] = useState({ amount: 0, date: todayLocal(), notes: '' });
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [goalsData, revs, streamsData, exps, pymts, membersData, projs, allocs, others, recData, linkData] = await Promise.all([
        supabase.from('financial_goals').select('*').order('priority', { ascending: false }),
        supabase.from('revenues').select('*'),
        db.get<IncomeStream>('income_streams'),
        supabase.from('expenses').select('*'),
        supabase.from('production_payments').select('*'),
        db.get<TeamMember>('team_members'),
        db.get<Project>('projects'),
        db.get<ProjectAllocation>('project_allocations'),
        supabase.from('other_payments').select('*'),
        supabase.from('recurring_expenses').select('*').eq('is_active', true),
        supabase.from('project_revenue_links').select('*')
      ]);
      
      setGoals(goalsData.data || []);
      setAllRevenues(revs.data || []);
      setStreams(streamsData || []);
      setAllExpenses(exps.data || []);
      setAllPayments(pymts.data || []);
      setMembers(membersData || []);
      setProjects(projs || []);
      setAllocations(allocs || []);
      setAllOtherPayments(others.data || []);
      setRecurringExpenses(recData.data || []);
      setLinks(linkData.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);
  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [chatHistory, isTyping]);

  const goalsWithDynamicProgress = useMemo(() => {
    return goals.map(goal => {
      const contributions = allPayments.filter(p => 
        p.payment_type === 'savings' && 
        (p.notes?.includes(`Goal: ${goal.name}`) || p.notes === goal.name)
      );
      const dynamicProgress = contributions.reduce((sum, p) => sum + Number(p.total_amount), 0);
      return { ...goal, current_progress: dynamicProgress, contributions };
    });
  }, [goals, allPayments]);

  const financialSummary = useMemo(() => {
    // Unify logic with Dashboard view to ensure negative balances are reflected
    const totalGross = allRevenues.reduce((sum, r) => sum + Number(r.total_sale || 0), 0);
    const totalFees = allRevenues.reduce((sum, r) => sum + (Number(r.total_sale || 0) * Number(r.platform_fee_percent || 0) / 100), 0);
    const totalOpEx = allExpenses.filter(e => !e.is_production).reduce((sum, e) => sum + Number(e.amount || 0), 0);
    const totalRec = recurringExpenses.reduce((sum, r) => sum + Number(r.amount || 0), 0);
    const totalDev = allPayments.filter(p => p.payment_type === 'developer').reduce((sum, p) => sum + Number(p.total_amount || 0), 0);
    const totalOtherPaid = allOtherPayments.filter(o => o.is_paid).reduce((sum, o) => sum + Number(o.amount || 0), 0);
    const totalSavings = allPayments.filter(p => p.payment_type === 'savings').reduce((sum, p) => sum + Number(p.total_amount), 0);

    let totalPartnerComms = 0;
    allRevenues.forEach(rev => {
      const stream = streams.find(s => s.id === rev.income_stream_id);
      if (!stream) return;
      const details = calculateRevenueDetails(rev, stream, allExpenses, allPayments, allRevenues, projects, allocations, links);
      Object.entries(details.commissions).forEach(([name, amount]) => {
        if (members.some(m => m.name === name && m.role === 'Partner')) totalPartnerComms += amount;
      });
    });

    // Retained Profit = Gross - Fees - Operational Burn - Developer Pay - Ad-hoc Pay - Accrued Partner Shares
    const retainedProfit = totalGross - totalFees - totalOpEx - totalRec - totalDev - totalPartnerComms - totalOtherPaid;
    // Current Balance = Profit - Funds already deployed to savings
    const accountBalance = retainedProfit - totalSavings;

    const now = new Date();
    const currentMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const monthlyGross = allRevenues.filter(r => r.date.startsWith(currentMonthPrefix)).reduce((s, r) => s + Number(r.total_sale), 0);
    const monthlyExpenses = allExpenses.filter(e => e.date.startsWith(currentMonthPrefix)).reduce((s, e) => s + Number(e.amount), 0);

    return { accountBalance, retainedProfit, monthlySurplus: monthlyGross - monthlyExpenses };
  }, [allRevenues, streams, allExpenses, allPayments, members, projects, allocations, allOtherPayments, recurringExpenses, links]);

  const sendMessage = async (text: string = userInput) => {
    if (!text.trim()) return;
    const userMsg = { role: 'user' as const, content: text, timestamp: new Date().toLocaleTimeString() };
    setChatHistory(prev => [...prev, userMsg]);
    setUserInput('');
    setIsTyping(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const systemInstruction = `
        You are the Taskronize Financial Wealth Strategist.
        - ACTUAL ACCOUNT BALANCE: $${financialSummary.accountBalance.toFixed(2)}
        - RETAINED PROFIT: $${financialSummary.retainedProfit.toFixed(2)}
        - MONTHLY SURPLUS: $${financialSummary.monthlySurplus.toFixed(2)}
        - DIRECTIVES: "${globalInstructions}"
        If balance is negative, focus exclusively on debt reduction and lean operations.
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: chatHistory.concat(userMsg).map(m => ({ role: m.role, parts: [{ text: m.content }] })),
        config: { systemInstruction }
      });

      setChatHistory(prev => [...prev, { role: 'model', content: response.text || "I've analyzed your data.", timestamp: new Date().toLocaleTimeString() }]);
    } catch (err) {
      setChatHistory(prev => [...prev, { role: 'model', content: "Communication interrupted.", timestamp: new Date().toLocaleTimeString() }]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleDeleteGoal = async (id: number) => {
    if (!confirm('Are you sure you want to delete this wealth plan? Associated savings history will remain in payments but the target tracking will be lost.')) return;
    try {
      const { error } = await supabase.from('financial_goals').delete().eq('id', id);
      if (error) throw error;
      loadData();
    } catch (err) {
      alert('Failed to delete goal.');
    }
  };

  const formatCurrency = (val: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val);

  return (
    <div className="space-y-5 duration-500 pb-8">
      <div className="flex justify-between items-center px-2 md:px-0">
        <p className="text-sm text-gray-500">Savings goals and advice based on your recent figures.</p>
        <button onClick={loadData} aria-label="Refresh" className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50"><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /></button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col h-[calc(100vh-190px)] min-h-[480px]">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2"><PiggyBank size={18} className="text-gray-400" /> Savings plans</h2>
            <button 
              onClick={() => { setSelectedGoal({}); setShowGoalModal(true); }} 
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-ink-600 text-white text-sm font-medium hover:bg-ink-700"
            >
              <Plus size={15} /> New plan
            </button>
          </div>
          
          <div className="flex-1 overflow-y-auto pr-2 space-y-4 scrollbar-hide">
            {goalsWithDynamicProgress.map(goal => (
              <div key={goal.id} className="p-6 border border-gray-100 rounded-xl bg-gray-50/30 group relative overflow-hidden transition-all hover:border-gray-200">
                <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-all z-10 bg-white/80 backdrop-blur-sm p-1.5 rounded-xl shadow-sm border border-gray-100 transform translate-x-2 group-hover:translate-x-0">
                  <button onClick={(e) => { e.stopPropagation(); setSelectedGoal(goal); setShowGoalModal(true); }} className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors">
                    <Edit2 size={14} />
                  </button>
                  <button onClick={(e) => { e.stopPropagation(); handleDeleteGoal(goal.id); }} className="p-1.5 text-gray-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors">
                    <Trash2 size={14} />
                  </button>
                </div>

                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-2xl shadow-sm border border-gray-50">{goal.icon || '💰'}</div>
                    <div>
                      <h3 className="font-semibold text-gray-900">{goal.name}</h3>
                      <p className="text-xs text-gray-500">Target: {goal.target_date || 'Ongoing'}</p>
                    </div>
                  </div>
                </div>
                
                <div className="h-3 bg-white rounded-full overflow-hidden border border-gray-100 mb-2">
                  <div 
                    className={`h-full transition-all duration-1000 rounded-full ${goal.current_progress >= goal.target_amount ? 'bg-emerald-500' : 'bg-brand'}`} 
                    style={{ width: `${Math.min(100, (goal.current_progress / goal.target_amount) * 100)}%` }} 
                  />
                </div>
                <div className="flex justify-between text-xs font-semibold capitalize">
                  <span className="text-gray-900">{formatCurrency(goal.current_progress)} Settled</span>
                  <span className="text-gray-400">{formatCurrency(goal.target_amount)} Goal</span>
                </div>
              </div>
            ))}
            {goals.length === 0 && (
              <div className="text-center py-12 text-gray-400">
                <p className="text-xs font-semibold">No wealth plans active.</p>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 flex flex-col h-[calc(100vh-190px)] min-h-[480px] overflow-hidden">
          <header className="p-5 border-b bg-gray-50/30">
            <div className="flex items-center gap-4 mb-5">
              <div className="w-12 h-12 bg-ink-600 text-white rounded-2xl flex items-center justify-center shadow-lg"><Bot size={24} /></div>
              <div><h3 className="font-semibold text-gray-900">AI Strategist</h3><p className="text-xs text-gray-500">Directives Active</p></div>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="p-5 bg-white border border-gray-100 rounded-3xl flex flex-col shadow-sm">
                <span className="text-xs text-gray-500 flex items-center gap-1.5 mb-1"><Landmark size={12} className="text-indigo-500" /> Net Liquidity</span>
                <span className={`text-xl font-semibold tracking-tight ${financialSummary.accountBalance >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>{formatCurrency(financialSummary.accountBalance)}</span>
              </div>
              <div className="p-5 bg-white border border-gray-100 rounded-3xl flex flex-col shadow-sm">
                <span className="text-xs text-gray-500 flex items-center gap-1.5 mb-1"><AlertCircle size={12} className="text-amber-500" /> Monthly Surplus</span>
                <span className="text-xl font-semibold tracking-tight text-gray-900">{formatCurrency(financialSummary.monthlySurplus)}</span>
              </div>
            </div>
          </header>

          <div className="flex-1 overflow-y-auto p-5 space-y-4 scrollbar-hide">
            {chatHistory.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}  `}>
                <div className={`max-w-[85%] px-6 py-4 rounded-xl ${msg.role === 'user' ? 'bg-ink-600 text-white' : 'bg-gray-50 border text-gray-900 font-medium'}`}>{msg.content}</div>
              </div>
            ))}
            {isTyping && <div className="flex justify-start"><div className="bg-gray-50 px-6 py-4 rounded-xl border border-gray-100 flex items-center gap-2"><Loader2 size={16} className="animate-spin text-indigo-500" /> <span className="text-xs font-semibold text-indigo-600 capitalize">Consulting Guardrails...</span></div></div>}
            <div ref={messagesEndRef} />
          </div>

          <div className="p-5 border-t bg-white">
            <div className="flex gap-4 p-2 bg-gray-50 rounded-xl border border-gray-100 focus-within:ring-2 focus-within:ring-indigo-100 transition-all">
              <input 
                type="text" 
                value={userInput} 
                onChange={e => setUserInput(e.target.value)} 
                onKeyPress={e => e.key === 'Enter' && sendMessage()} 
                placeholder="Ask about your financial status..." 
                className="flex-1 px-6 bg-transparent outline-none text-sm placeholder:text-gray-300 focus:border-ink-400 focus:ring-2 focus:ring-ink-100" 
              />
              <button onClick={() => sendMessage()} disabled={!userInput.trim() || isTyping} className="w-12 h-12 bg-ink-600 text-white rounded-full flex items-center justify-center disabled:opacity-50 transition-all shadow-lg active:scale-95"><ArrowRight size={20} /></button>
            </div>
          </div>
        </div>
      </div>

      <Modal 
        title={selectedGoal.id ? 'Edit Wealth Plan' : 'New Wealth Plan'} 
        isOpen={showGoalModal} 
        onClose={() => setShowGoalModal(false)} 
        onSave={async () => {
          if (!selectedGoal.name || !selectedGoal.target_amount) return alert('Fill required fields');
          try {
            if (selectedGoal.id) await supabase.from('financial_goals').update(selectedGoal).eq('id', selectedGoal.id);
            else await supabase.from('financial_goals').insert({ ...selectedGoal, current_progress: 0 });
            setShowGoalModal(false); loadData();
          } catch (err) { alert('Save failed'); }
        }}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-4 gap-4">
            <div className="col-span-1 space-y-2">
              <label className="text-sm font-medium text-gray-700">Icon</label>
              <input type="text" value={selectedGoal.icon || ''} onChange={e => setSelectedGoal({...selectedGoal, icon: e.target.value})} placeholder="💰" className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-center text-xl" />
            </div>
            <div className="col-span-3 space-y-2">
              <label className="text-sm font-medium text-gray-700">Goal Name</label>
              <input type="text" value={selectedGoal.name || ''} onChange={e => setSelectedGoal({...selectedGoal, name: e.target.value})} placeholder="e.g. Rainy Day Fund" className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm" />
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">Target Amount ($)</label>
            <input type="number" value={selectedGoal.target_amount || ''} onChange={e => setSelectedGoal({...selectedGoal, target_amount: parseFloat(e.target.value)})} className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm" />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">Monthly Allocation Target ($)</label>
            <input type="number" value={selectedGoal.monthly_allocation || ''} onChange={e => setSelectedGoal({...selectedGoal, monthly_allocation: parseFloat(e.target.value)})} className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm" placeholder="Auto-suggested monthly savings..." />
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default AIAdvisorView;
