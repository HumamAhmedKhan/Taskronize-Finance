import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { 
  Download, 
  Upload, 
  Loader2, 
  Database, 
  DollarSign, 
  Briefcase, 
  CreditCard, 
  FileText, 
  Calendar, 
  Users,
  CheckCircle2,
  AlertCircle,
  HardDrive
} from 'lucide-react';

const BackupView: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [success, setSuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showImportConfirm, setShowImportConfirm] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({
    revenues: 0,
    projects: 0,
    expenses: 0,
    production_payments: 0,
    other_payments: 0,
    team_members: 0
  });

  const fetchCounts = async () => {
    try {
      const tables = ['revenues', 'projects', 'expenses', 'production_payments', 'other_payments', 'team_members'];
      const newCounts: Record<string, number> = {};
      
      for (const table of tables) {
        const { count, error } = await supabase.from(table).select('*', { count: 'exact', head: true });
        if (!error) {
          newCounts[table] = count || 0;
        }
      }
      setCounts(newCounts);
    } catch (err) {
      console.error('Error fetching table counts:', err);
    }
  };

  useEffect(() => {
    fetchCounts();
  }, []);

  const handleExportFullJSON = async () => {
    setLoading(true);
    setMsg('Collecting all data from Supabase...');
    setSuccess(false);
    try {
      const tables = [
        'users', 'team_members', 'income_streams', 'revenues', 
        'projects', 'project_allocations', 'expenses', 
        'production_payments', 'payment_project_rows', 'other_payments',
        'recurring_expenses', 'project_revenue_links'
      ];
      
      const data: any = {};
      for (const table of tables) {
        const { data: tableData, error } = await supabase.from(table).select('*');
        if (error) throw error;
        data[table] = tableData || [];
      }
      
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `taskronize_full_backup_${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      setMsg('Full System Export successful!');
      setSuccess(true);
    } catch (err: any) {
      setMsg(`Export failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleExportCSV = async (table: string, fileName: string) => {
    setLoading(true);
    try {
      const { data, error } = await supabase.from(table).select('*');
      if (error) throw error;
      if (!data || data.length === 0) {
        alert('No data to export for this module.');
        return;
      }
      
      const headers = Object.keys(data[0]);
      const csvContent = [
        headers.join(','),
        ...data.map(row => headers.map(h => {
          const val = row[h];
          if (val === null || val === undefined) return '""';
          return `"${String(val).replace(/"/g, '""')}"`;
        }).join(','))
      ].join('\n');
      
      const blob = new Blob([csvContent], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${fileName}_${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
    } catch (err: any) {
      console.error(err);
      alert(`CSV Export failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Show confirmation modal instead of confirm()
    setImportFile(file);
    setShowImportConfirm(true);
  };

  const runImport = async (file: File) => {
    setLoading(true);
    setMsg('Initializing System Recovery...');
    setSuccess(false);
    setShowImportConfirm(false);

    try {
      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const rawData = JSON.parse(event.target?.result as string);

          // STRICT ORDER for foreign keys
          const tableOrder = [
            'users',
            'team_members',
            'income_streams',
            'revenues',
            'projects',
            'expenses',
            'recurring_expenses',
            'project_allocations',
            'production_payments',
            'payment_project_rows',
            'other_payments',
            'project_revenue_links'
          ];

          let totalCount = 0;
          for (const table of tableOrder) {
            const records = rawData[table];
            if (records && Array.isArray(records) && records.length > 0) {
              setMsg(`Restoring ${table} (${records.length} items)...`);

              const chunkSize = 100;
              for (let i = 0; i < records.length; i += chunkSize) {
                const chunk = records.slice(i, i + chunkSize);
                const { error } = await supabase.from(table).upsert(chunk, {
                  onConflict: 'id',
                  ignoreDuplicates: false
                });

                if (error) {
                  console.error(`Error importing ${table}:`, error);
                  throw new Error(`Conflict in ${table}: ${error.message}`);
                }
              }
              totalCount += records.length;
            }
          }

          setMsg(`System Restored Successfully! (${totalCount} records processed)`);
          setSuccess(true);
          fetchCounts();
        } catch (err: any) {
          console.error(err);
          setMsg(`Recovery Failed: ${err.message}`);
        } finally {
          setLoading(false);
          if (fileInputRef.current) fileInputRef.current.value = '';
          setImportFile(null);
        }
      };
      reader.readAsText(file);
    } catch (err) {
      setMsg('Error parsing file.');
      setLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setImportFile(null);
    }
  };

  const handleCancelImport = () => {
    setShowImportConfirm(false);
    setImportFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="space-y-4 duration-700 max-w-[1200px] mx-auto pb-4">
      {/* Header Area */}
      <p className="text-sm text-gray-500">Manage system-wide data integrity and historical snapshots.</p>

      {/* Full backup */}
      <section className="bg-white border border-gray-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-ink-50 text-ink-600 flex items-center justify-center shrink-0">
            <Database size={20} />
          </div>
          <div>
            <h3 className="text-base font-semibold text-gray-900">Full backup</h3>
            <p className="text-sm text-gray-500 mt-0.5 max-w-lg">Every record and relationship in one JSON file, for disaster recovery. Importing overwrites records with matching IDs.</p>
          </div>
        </div>
        <div className="flex gap-2 shrink-0">
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-gray-200 bg-white text-gray-800 text-sm font-medium hover:bg-gray-50 disabled:opacity-60"
          >
            {loading ? <Loader2 className="animate-spin" size={15} /> : <Upload size={15} />}
            Import JSON
          </button>
          <button
            onClick={handleExportFullJSON}
            disabled={loading}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-ink-600 text-white text-sm font-medium hover:bg-ink-700 disabled:opacity-60"
          >
            {loading ? <Loader2 className="animate-spin" size={15} /> : <Download size={15} />}
            Download JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={handleImport}
          />
        </div>
      </section>

      {/* Status Notifications */}
      {msg && (
        <div role="status" className={`px-4 py-3 rounded-xl flex items-center gap-3 text-sm font-medium border ${
          success ? 'bg-green-50 text-green-700 border-green-100' : 'bg-indigo-50 text-indigo-700 border-indigo-100'
        }`}>
          {success ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          {msg}
        </div>
      )}

      {/* Import Confirmation Modal */}
      {showImportConfirm && importFile && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-5 scale-in-95 duration-200">
            <h3 className="text-2xl font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <AlertCircle size={28} className="text-amber-500" />
              Confirm Data Import
            </h3>
            <div className="space-y-4 mb-6">
              <p className="text-slate-600 font-medium">
                This will overwrite existing records where IDs match. Current record counts:
              </p>
              <div className="bg-slate-50 rounded-lg p-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Revenues:</span>
                  <span className="font-semibold text-slate-900">{counts.revenues}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Projects:</span>
                  <span className="font-semibold text-slate-900">{counts.projects}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Expenses:</span>
                  <span className="font-semibold text-slate-900">{counts.expenses}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Outgoing Payments:</span>
                  <span className="font-semibold text-slate-900">{counts.production_payments}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Other Payments:</span>
                  <span className="font-semibold text-slate-900">{counts.other_payments}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Team Members:</span>
                  <span className="font-semibold text-slate-900">{counts.team_members}</span>
                </div>
              </div>
              <p className="text-xs text-red-600 font-semibold capitalize">
                This action cannot be undone. Export a backup first if you haven't already.
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={handleCancelImport}
                className="flex-1 px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-900 rounded-lg font-semibold text-sm capitalize transition-all"
              >
                Cancel
              </button>
              <button
                onClick={() => runImport(importFile)}
                className="flex-1 px-4 py-3 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold text-sm capitalize transition-all"
              >
                Yes, Import & Overwrite
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Module Specific Export Grid */}
      <div className="space-y-4">
        <h4 className="text-[11px] font-semibold text-slate-400 capitalize px-2 flex items-center gap-3">
          <div className="h-px bg-slate-200 flex-1"></div>
          Specific Module Exports
          <div className="h-px bg-slate-200 flex-1"></div>
        </h4>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <ExportCard 
            title="Revenues" 
            count={counts.revenues} 
            icon={<DollarSign />} 
            color="bg-emerald-50 text-emerald-500"
            onClick={() => handleExportCSV('revenues', 'revenues_export')}
            loading={loading}
          />
          <ExportCard 
            title="Projects" 
            count={counts.projects} 
            icon={<Briefcase />} 
            color="bg-blue-50 text-blue-500"
            onClick={() => handleExportCSV('projects', 'projects_export')}
            loading={loading}
          />
          <ExportCard 
            title="Expenses" 
            count={counts.expenses} 
            icon={<CreditCard />} 
            color="bg-rose-50 text-rose-500"
            onClick={() => handleExportCSV('expenses', 'expenses_export')}
            loading={loading}
          />
          <ExportCard 
            title="Outgoing Payments" 
            count={counts.production_payments} 
            icon={<FileText />} 
            color="bg-indigo-50 text-indigo-500"
            onClick={() => handleExportCSV('production_payments', 'outgoing_payments_export')}
            loading={loading}
          />
          <ExportCard 
            title="Other Payments" 
            count={counts.other_payments} 
            icon={<Calendar />} 
            color="bg-violet-50 text-violet-500"
            onClick={() => handleExportCSV('other_payments', 'other_payments_export')}
            loading={loading}
          />
          <ExportCard 
            title="Team Members" 
            count={counts.team_members} 
            icon={<Users />} 
            color="bg-amber-50 text-amber-500"
            onClick={() => handleExportCSV('team_members', 'team_members_export')}
            loading={loading}
          />
        </div>
      </div>
    </div>
  );
};

interface ExportCardProps {
  title: string;
  count: number;
  icon: React.ReactNode;
  color: string;
  onClick: () => void;
  loading: boolean;
}

const ExportCard: React.FC<ExportCardProps> = ({ title, count, icon, color, onClick, loading }) => {
  return (
    <div className="bg-white rounded-xl border border-slate-100 p-6 hover:border-slate-300 transition-all group shadow-sm hover:shadow-2xl hover:-translate-y-1 duration-300 relative overflow-hidden">
      <div className={`absolute -right-6 -bottom-6 opacity-5 scale-150 rotate-12 transition-transform group-hover:rotate-0 duration-500`}>
        {icon}
      </div>

      <div className="flex items-start justify-between mb-6">
        <div className={`w-20 h-20 rounded-xl flex items-center justify-center text-3xl ${color} transition-all group-hover:scale-110 shadow-sm`}>
          {icon}
        </div>
      </div>
      <div className="space-y-2 mb-6">
        <h5 className="text-2xl font-semibold text-gray-900 tracking-tight">{title}</h5>
        <p className="text-[11px] font-semibold text-slate-400 capitalize">{count} RECORDED ITEMS</p>
      </div>
      <button 
        onClick={onClick}
        disabled={loading}
        className="w-full py-5 bg-slate-50 group-hover:bg-ink-600 group-hover:text-white text-slate-400 font-semibold text-[11px] capitalize rounded-xl transition-all flex items-center justify-center gap-3 border border-slate-100 group-hover:border-[#0f172a] shadow-sm hover:"
      >
        <Download size={18} />
        Export CSV
      </button>
    </div>
  );
};

export default BackupView;