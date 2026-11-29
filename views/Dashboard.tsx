
import React, { useState, useEffect, useMemo } from 'react';
import { supabase, db } from '../lib/supabase';
import { Revenue, IncomeStream, Expense, ProductionPayment, Project, ProjectAllocation, TeamMember, OtherPayment, RecurringExpense } from '../types';
import { calculateRevenueDetails } from '../utils/calculations';
import { TrendingUp, TrendingDown } from 'lucide-react';

interface DashboardProps {
  startDate: string;
  endDate: string;
  /** Optional: lets the mobile layout jump to another page. Visibility is decided by App (isTabVisible). */
  onNavigate?: (tab: string) => void;
  canOpen?: (tab: string) => boolean;
}

const Dashboard: React.FC<DashboardProps> = ({ startDate, endDate, onNavigate, canOpen }) => {
  const [data, setData] = useState<{
    revenues: Revenue[]; streams: IncomeStream[]; expenses: Expense[]; payments: ProductionPayment[];
    projects: Project[]; allocations: ProjectAllocation[]; members: TeamMember[];
    otherPayments: OtherPayment[]; recurringExpenses: RecurringExpense[];
  }>({ revenues: [], streams: [], expenses: [], payments: [], projects: [], allocations: [], members: [], otherPayments: [], recurringExpenses: [] });

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [revs, streams, exps, pymts, projs, allocs, members, others, recurring] = await Promise.all([
          supabase.from('revenues').select('*').gte('date', startDate).lte('date', endDate),
          db.get<IncomeStream>('income_streams'),
          supabase.from('expenses').select('*').gte('date', startDate).lte('date', endDate),
          supabase.from('production_payments').select('*').gte('date', startDate).lte('date', endDate),
          db.get<Project>('projects'),
          db.get<ProjectAllocation>('project_allocations'),
          db.get<TeamMember>('team_members'),
          supabase.from('other_payments').select('*').gte('date', startDate).lte('date', endDate),
          supabase.from('recurring_expenses').select('*').eq('is_active', true)
        ]);
        setData({ revenues: revs.data || [], streams, expenses: exps.data || [], payments: pymts.data || [], projects: projs, allocations: allocs, members, otherPayments: others.data || [], recurringExpenses: recurring.data || [] });
      } catch (err) { console.error(err); } finally { setLoading(false); }
    };
    fetchData();
  }, [startDate, endDate]);

  const stats = useMemo(() => {
    const { revenues, streams, expenses, payments, allocations, members, otherPayments, projects, recurringExpenses } = data;
    
    // Core Sums
    const totalGross = revenues.reduce((sum: number, r) => sum + Number(r.total_sale || 0), 0);
    const totalFees = revenues.reduce((sum: number, r) => sum + (Number(r.total_sale || 0) * Number(r.platform_fee_percent || 0) / 100), 0);
    const totalOpEx = expenses.filter(e => !e.is_production).reduce((sum: number, e) => sum + Number(e.amount || 0), 0);
    const totalRec = recurringExpenses.reduce((sum: number, r) => sum + Number(r.amount || 0), 0);
    const totalDev = payments.filter(p => p.payment_type === 'developer').reduce((sum: number, p) => sum + Number(p.total_amount || 0), 0);
    const totalOtherPaid = otherPayments.filter(o => o.is_paid).reduce((sum: number, o) => sum + Number(o.amount || 0), 0);
    const totalSavings = payments.filter(p => p.payment_type === 'savings').reduce((sum: number, p) => sum + Number(p.total_amount), 0);

    // Planned Production Cost: Sum of allocations for projects in the date range
    const plannedProductionCost = allocations.filter(a => {
        const proj = projects.find(p => p.id === a.project_id);
        return proj && proj.date >= startDate && proj.date <= endDate;
    }).reduce((sum: number, a) => sum + Number(a.amount), 0);

    // Partner Logic
    const partnerTotals: Record<string, number> = {};
    members.filter(m => m.role === 'Partner').forEach(p => partnerTotals[p.name] = 0);

    revenues.forEach(rev => {
      const stream = streams.find(s => s.id === rev.income_stream_id);
      if (!stream) return;
      const details = calculateRevenueDetails(rev, stream, expenses, payments, revenues, projects, allocations, [], startDate, endDate);
      Object.entries(details.commissions).forEach(([name, amount]) => {
        if (partnerTotals[name] !== undefined) partnerTotals[name] += Number(amount);
      });
    });

    const totalPartnerComms = Object.values(partnerTotals).reduce((sum: number, val: number) => sum + val, 0);
    
    // Profit Calculation
    const totalExpenses = totalFees + totalOpEx + totalRec + totalDev + totalPartnerComms + totalOtherPaid;
    const retainedProfit = totalGross - totalExpenses;

    return { 
        totalGross, 
        totalFees, 
        totalOpEx, 
        totalRec, 
        totalDev, 
        totalSavings, 
        partnerTotals, 
        retainedProfit, 
        plannedProductionCost, 
        totalOtherPaid 
    };
  }, [data, startDate, endDate]);

  const formatCurrency = (val: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val);

  if (loading) return (
    <div className="flex items-center justify-center py-16 gap-3 text-sm text-gray-500">
      <div className="w-5 h-5 border-2 border-gray-300 border-t-ink-600 rounded-full animate-spin" />
      Loading figures…
    </div>
  );

  const mobileTiles: { label: string; value: number; tone: 'green' | 'red' | 'plain'; tab: string }[] = [
    { label: 'Gross revenue', value: stats.totalGross, tone: 'green', tab: 'revenue' },
    { label: 'Planned production', value: stats.plannedProductionCost, tone: 'plain', tab: 'projects' },
    { label: 'Actual production', value: stats.totalDev, tone: 'red', tab: 'payments' },
    { label: 'Platform fees', value: stats.totalFees, tone: 'red', tab: 'incomeStreams' },
    { label: 'Regular expenses', value: stats.totalOpEx + stats.totalRec, tone: 'red', tab: 'expenses' },
    { label: 'Other paid items', value: stats.totalOtherPaid, tone: 'red', tab: 'payments' },
  ];
  const canGo = (tab: string) => !!onNavigate && (!canOpen || canOpen(tab));
  const costsOut = stats.totalGross - stats.retainedProfit;
  const partnerSum = Object.values(stats.partnerTotals).reduce((a: number, b) => a + Number(b), 0);
  // Where revenue went. When the period ran at a loss, the bar is scaled to costs instead of revenue.
  const split: { label: string; value: number; bar: string; tab?: string }[] = [
    { label: 'Kept as profit', value: Math.max(0, stats.retainedProfit), bar: 'bg-emerald-600' },
    { label: 'Partner payouts', value: partnerSum, bar: 'bg-ink-600', tab: 'payments' },
    { label: 'Production paid', value: stats.totalDev, bar: 'bg-ink-300', tab: 'payments' },
    { label: 'Regular expenses', value: stats.totalOpEx + stats.totalRec, bar: 'bg-amber-500', tab: 'expenses' },
    { label: 'Platform fees', value: stats.totalFees, bar: 'bg-gray-400', tab: 'incomeStreams' },
    { label: 'Other paid items', value: stats.totalOtherPaid, bar: 'bg-rose-400', tab: 'payments' },
  ];
  const splitBase = Math.max(stats.totalGross, costsOut);
  const quickActions = [
    { label: 'Revenue', tab: 'revenue', primary: true },
    { label: 'Expense', tab: 'expenses', primary: false },
    { label: 'Payment', tab: 'payments', primary: false },
  ].filter(a => canGo(a.tab));

  return (
    <div className="space-y-4 duration-700 pb-4">

      {/* ===== Mobile layout ===== */}
      <div className="md:hidden space-y-4 -mt-1">
        <section className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium capitalize text-gray-500">Net profit</span>
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${stats.retainedProfit >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
              {stats.retainedProfit >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
              {stats.retainedProfit >= 0 ? 'Profit' : 'Loss'}
            </span>
          </div>
          <p className={`text-[34px] leading-none font-semibold tracking-tight ${stats.retainedProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>{formatCurrency(stats.retainedProfit)}</p>
          <div className="grid grid-cols-2 gap-2.5 pt-3.5 border-t border-gray-100">
            <div>
              <p className="text-xs text-gray-500">Revenue in</p>
              <p className="text-base font-semibold text-gray-900">{formatCurrency(stats.totalGross)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Costs out</p>
              <p className="text-base font-semibold text-gray-900">{formatCurrency(costsOut)}</p>
            </div>
          </div>
        </section>

        {quickActions.length > 0 && (
          <div className="flex gap-2">
            {quickActions.map(a => (
              <button
                key={a.tab}
                onClick={() => onNavigate?.(a.tab)}
                className={`flex-1 h-11 rounded-xl text-sm font-medium flex items-center justify-center gap-1.5 ${a.primary ? 'bg-indigo-600 text-white' : 'bg-white border border-gray-200 text-gray-900'}`}
              >
                <span aria-hidden="true" className="text-base leading-none">+</span> {a.label}
              </button>
            ))}
          </div>
        )}

        <div className="flex items-baseline justify-between">
          <h2 className="text-[15px] font-semibold text-gray-900">Breakdown</h2>
          {onNavigate && <span className="text-xs text-gray-500">Tap a tile for details</span>}
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {mobileTiles.map(t => {
            const color = t.tone === 'green' ? 'text-emerald-700' : t.tone === 'red' ? 'text-rose-600' : 'text-gray-900';
            const inner = (
              <>
                <span className="block text-xs text-gray-500">{t.label}</span>
                <span className={`block text-[17px] font-semibold mt-1 ${color}`}>{formatCurrency(t.value)}</span>
              </>
            );
            return canGo(t.tab) ? (
              <button key={t.label} onClick={() => onNavigate?.(t.tab)} className="text-left bg-white rounded-2xl border border-gray-200 p-3.5 min-h-[76px] active:bg-gray-50">{inner}</button>
            ) : (
              <div key={t.label} className="bg-white rounded-2xl border border-gray-200 p-3.5 min-h-[76px]">{inner}</div>
            );
          })}
        </div>

        {Object.keys(stats.partnerTotals).length > 0 && (
          <section className="bg-white rounded-2xl border border-gray-200 px-4 py-1">
            <h2 className="text-xs font-medium capitalize text-gray-500 pt-3 pb-1">Partner payouts</h2>
            <ul className="divide-y divide-gray-100">
              {Object.entries(stats.partnerTotals).map(([name, amount]) => (
                <li key={name} className="flex items-center justify-between py-3">
                  <span className="text-sm text-gray-700">{name}</span>
                  <span className="text-sm font-semibold text-rose-600">{formatCurrency(amount as number)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {/* ===== Desktop layout ===== */}
      <div className="hidden md:block md:!mt-0 space-y-4">
        {/* Net profit and where the revenue went */}
        <section className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
            <div>
              <h2 className="text-sm text-gray-500">Net profit</h2>
              <div className="flex items-baseline gap-3 mt-1">
                <p className={`text-[32px] leading-none font-semibold tracking-tight ${stats.retainedProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>{formatCurrency(stats.retainedProfit)}</p>
                {stats.totalGross > 0 && (
                  <span className={`text-sm font-medium ${stats.retainedProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                    {Math.round((stats.retainedProfit / stats.totalGross) * 100)}% margin
                  </span>
                )}
              </div>
            </div>
            <dl className="flex gap-10">
              <div>
                <dt className="text-sm text-gray-500">Revenue in</dt>
                <dd className="text-lg font-semibold text-gray-900 mt-0.5">{formatCurrency(stats.totalGross)}</dd>
              </div>
              <div>
                <dt className="text-sm text-gray-500">Costs out</dt>
                <dd className="text-lg font-semibold text-gray-900 mt-0.5">{formatCurrency(costsOut)}</dd>
              </div>
            </dl>
          </div>

          {/* Each dollar of revenue, split by where it went */}
          {splitBase > 0 && (
            <div className="mt-5">
              <div className="flex h-2.5 rounded-full overflow-hidden bg-gray-100" role="img" aria-label="Where revenue went">
                {split.filter(s => s.value > 0).map(s => (
                  <div key={s.label} className={s.bar} style={{ width: `${(s.value / splitBase) * 100}%` }} title={`${s.label}: ${formatCurrency(s.value)}`} />
                ))}
              </div>
              <ul className="mt-4 grid grid-cols-3 xl:grid-cols-6 gap-px bg-gray-100 rounded-lg overflow-hidden border border-gray-100">
                {split.map(s => {
                  const body = (
                    <>
                      <span className="flex items-center gap-1.5 text-xs text-gray-500">
                        <span className={`w-2 h-2 rounded-sm ${s.bar}`} aria-hidden="true" />
                        {s.label}
                      </span>
                      <span className="block text-[15px] font-semibold text-gray-900 mt-1">{formatCurrency(s.value)}</span>
                      <span className="block text-xs text-gray-500">{splitBase > 0 ? `${((s.value / splitBase) * 100).toFixed(1)}%` : '—'}</span>
                    </>
                  );
                  return (
                    <li key={s.label} className="bg-white">
                      {s.tab && canGo(s.tab) ? (
                        <button onClick={() => onNavigate?.(s.tab!)} className="w-full h-full text-left px-3 py-2.5 hover:bg-gray-50">{body}</button>
                      ) : (
                        <div className="px-3 py-2.5">{body}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>

        <div className="grid grid-cols-2 gap-4">
          {/* Production: what was allocated vs what has actually been paid */}
          <section className="rounded-xl border border-gray-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-gray-900">Production</h2>
              {canGo('payments') && <button onClick={() => onNavigate?.('payments')} className="text-sm text-ink-600 hover:underline">Open payments</button>}
            </div>
            <dl className="grid grid-cols-2 gap-4 mt-3">
              <div>
                <dt className="text-sm text-gray-500">Planned (allocated in projects)</dt>
                <dd className="text-lg font-semibold text-gray-900 mt-0.5">{formatCurrency(stats.plannedProductionCost)}</dd>
              </div>
              <div>
                <dt className="text-sm text-gray-500">Paid (settled)</dt>
                <dd className="text-lg font-semibold text-gray-900 mt-0.5">{formatCurrency(stats.totalDev)}</dd>
              </div>
            </dl>
            {stats.plannedProductionCost > 0 && (
              <div className="mt-4">
                <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                  <div className="h-full bg-ink-500" style={{ width: `${Math.min(100, (stats.totalDev / stats.plannedProductionCost) * 100)}%` }} />
                </div>
                <p className="text-xs text-gray-500 mt-1.5">
                  {Math.round((stats.totalDev / stats.plannedProductionCost) * 100)}% of planned production paid this period
                </p>
              </div>
            )}
          </section>

          {/* Partner payouts */}
          <section className="rounded-xl border border-gray-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-gray-900">Partner payouts</h2>
              <span className="text-sm font-semibold text-gray-900">{formatCurrency(partnerSum)}</span>
            </div>
            {Object.keys(stats.partnerTotals).length === 0 ? (
              <p className="text-sm text-gray-500 mt-3">No partners set up. Add one on the Team page.</p>
            ) : (
              <ul className="mt-2 divide-y divide-gray-100">
                {Object.entries(stats.partnerTotals).map(([name, amount]) => (
                  <li key={name} className="flex items-center gap-3 py-2">
                    <span className="text-sm text-gray-700 w-32 truncate">{name}</span>
                    <div className="flex-1 h-1.5 rounded-full bg-gray-100 overflow-hidden">
                      <div className="h-full bg-ink-600" style={{ width: `${partnerSum > 0 ? ((amount as number) / partnerSum) * 100 : 0}%` }} />
                    </div>
                    <span className="text-sm font-medium text-gray-900 w-28 text-right">{formatCurrency(amount as number)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
