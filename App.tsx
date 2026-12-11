import { toLocalDateString, todayLocal } from './utils/dates';

import React, { useState, useEffect, useRef, createContext } from 'react';
import {
  LayoutDashboard,
  TrendingUp,
  Briefcase,
  CreditCard,
  Receipt,
  Users,
  Settings,
  Calendar,
  LogOut,
  Menu,
  X,
  Sparkles,
  DollarSign,
  Zap,
  Lock,
  Landmark,
  CheckSquare,
  ChevronDown,
  Bell,
  FileText,
  SquareKanban,
  Layers,
  HardDrive,
  PanelLeftClose,
  PanelLeftOpen
} from 'lucide-react';
import { User, PagePermissions, AppNotification } from './types';
import { supabase, loginEmail } from './lib/supabase';
import Login from './views/Login';
import Dashboard from './views/Dashboard';
import RevenueView from './views/RevenueView';
import ProjectsView from './views/ProjectsView';
import PaymentsView from './views/PaymentsView';
import ExpensesView from './views/ExpensesView';
import TeamView from './views/TeamView';
import UsersView from './views/UsersView';
import IncomeStreamsView from './views/IncomeStreamsView';
import MonthlyClosingView from './views/MonthlyClosingView';
import BackupView from './views/BackupView';
import AIAdvisorView from './views/AIAdvisorView';
import ProjectManagementView from './views/ProjectManagementView';
import MyEarningsView from './views/MyEarningsView';
import AutomationsView from './views/AutomationsView';
import WithdrawalsView from './views/WithdrawalsView';
import TasksView from './views/TasksView';
import InvoicesView from './views/InvoicesView';
import NotificationDropdown from './components/NotificationDropdown';
import { DateShortcuts } from './components/DateShortcuts';
import Modal from './components/Modal';
import OverdueTicker from './components/OverdueTicker';

interface AuthContextType {
  user: User | null;
  login: (user: User) => void;
  logout: () => void;
  canAccess: (page: keyof PagePermissions) => boolean;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [activeTab, setActiveTab] = useState<keyof PagePermissions>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(() => { try { return localStorage.getItem('tz_sidebar_open') !== '0'; } catch { return true; } });
  const [showPeriodPopover, setShowPeriodPopover] = useState(false);
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const periodRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  
  // Global Date State for consistent filtering across Dashboard & views
  const [startDate, setStartDate] = useState(() => {
    const now = new Date();
    return toLocalDateString(new Date(now.getFullYear(), now.getMonth(), 1));
  });
  const [endDate, setEndDate] = useState(todayLocal());
  const [showDateModal, setShowDateModal] = useState(false);
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
  const [changePwForm, setChangePwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [changePwError, setChangePwError] = useState('');
  const [changePwLoading, setChangePwLoading] = useState(false);

  // Tasks tab state (controlled — lifted so notifications can navigate to specific tab)
  const [tasksActiveTab, setTasksActiveTab] = useState<'personal' | 'team'>('personal');

  // Notification state
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [showNotifDropdown, setShowNotifDropdown] = useState(false);
  const [notifAdminUserId, setNotifAdminUserId] = useState<number | null>(null);
  const [notifAllUsers, setNotifAllUsers] = useState<{ id: number; name: string }[]>([]);
  const [dropdownPos, setDropdownPos] = useState({ top: 80, left: 16 });
  const bellRef = useRef<HTMLButtonElement>(null);
  const mobileBellRef = useRef<HTMLButtonElement>(null);
  const [showMoreSheet, setShowMoreSheet] = useState(false);
  const notifDropdownRef = useRef<HTMLDivElement>(null);

  // Derive the first tab a user is allowed to see, used on login and page reload
  const getFirstAccessibleTab = (userData: User): keyof PagePermissions => {
    const dashPerm = userData.permissions?.['dashboard'];
    if (dashPerm && dashPerm !== 'none') return 'dashboard';
    const allTabs: (keyof PagePermissions)[] = ['tasks', 'revenue', 'projects', 'projectManagement', 'payments', 'expenses', 'incomeStreams', 'invoices', 'team', 'users', 'monthlyClosing', 'backup', 'myEarnings'];
    const firstTab = allTabs.find(tab => {
      if (tab === 'tasks') {
        if (userData.user_type === 'admin') return true;
        const level = userData.permissions?.[tab];
        return !!level && level !== 'none';
      }
      if (tab === 'myEarnings') return userData.user_type === 'partner' || userData.user_type === 'team_member';
      if (tab === 'revenue' && userData.user_type === 'partner') return true;
      const level = userData.permissions?.[tab];
      return level === 'full' || level === 'edit-hidden';
    });
    return firstTab ?? 'dashboard';
  };

  useEffect(() => {
    localStorage.removeItem('taskronize_user');
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session) {
        const { data } = await supabase.from('users').select('*')
          .eq('auth_id', session.user.id).eq('status', 'active').maybeSingle();
        if (data) {
          setUser(data);
          setActiveTab(getFirstAccessibleTab(data));
        } else {
          await supabase.auth.signOut();
        }
      }
      setAuthChecked(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') setUser(null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const login = (userData: User) => {
    setUser(userData);
    setActiveTab(getFirstAccessibleTab(userData));
  };

  const logout = () => {
    supabase.auth.signOut().finally(() => setUser(null));
  };

  // Derived notification user id (admin can view other users' notifications)
  const notifUserId = (user?.user_type === 'admin' && notifAdminUserId) ? notifAdminUserId : (user?.id ?? 0);
  const unreadCount = notifications.filter(n => !n.is_read).length;

  const loadNotifications = async (uid: number) => {
    // Clean expired notifications
    await supabase.from('notifications').delete()
      .eq('user_id', uid)
      .lt('expires_at', new Date().toISOString());
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', uid)
      .order('created_at', { ascending: false })
      .limit(50);
    setNotifications(data || []);
  };

  // Load notifications on mount and when admin switches viewed user
  useEffect(() => {
    if (!user) return;
    const uid = (user.user_type === 'admin' && notifAdminUserId) ? notifAdminUserId : user.id;
    loadNotifications(uid);
  }, [user?.id, notifAdminUserId]);

  // Load all users for admin dropdown
  useEffect(() => {
    if (user?.user_type !== 'admin') return;
    supabase.from('users').select('id, name').then(({ data }) => {
      setNotifAllUsers(data || []);
      setNotifAdminUserId(prev => prev ?? (user?.id ?? null));
    });
  }, [user?.id, user?.user_type]);

  // Close the period popover and account menu on outside click or Escape
  useEffect(() => {
    if (!showPeriodPopover && !showAccountMenu) return;
    const onDown = (e: MouseEvent) => {
      if (periodRef.current && !periodRef.current.contains(e.target as Node)) setShowPeriodPopover(false);
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) setShowAccountMenu(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setShowPeriodPopover(false); setShowAccountMenu(false); } };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [showPeriodPopover, showAccountMenu]);

  // Close dropdown on click outside
  useEffect(() => {
    if (!showNotifDropdown) return;
    const handler = (e: MouseEvent) => {
      if (
        notifDropdownRef.current && !notifDropdownRef.current.contains(e.target as Node) &&
        !(bellRef.current && bellRef.current.contains(e.target as Node)) &&
        !(mobileBellRef.current && mobileBellRef.current.contains(e.target as Node))
      ) {
        setShowNotifDropdown(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showNotifDropdown]);

  const handleBellClick = (e?: React.MouseEvent<HTMLButtonElement>) => {
    const anchor = e?.currentTarget ?? bellRef.current;
    if (!showNotifDropdown && anchor) {
      const rect = anchor.getBoundingClientRect();
      // Keep the dropdown on screen on narrow (mobile) viewports
      const width = Math.min(380, window.innerWidth - 16);
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
      setDropdownPos({ top: rect.bottom + 8, left });
      loadNotifications(notifUserId);
    }
    setShowNotifDropdown(prev => !prev);
  };

  const handleMarkAllRead = async () => {
    await supabase.from('notifications').update({ is_read: true })
      .eq('user_id', notifUserId).eq('is_read', false);
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
  };

  const handleMarkNotifRead = async (id: number) => {
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
  };

  const handleNotifClick = async (notif: AppNotification) => {
    if (!notif.is_read) await handleMarkNotifRead(notif.id);
    setShowNotifDropdown(false);
    if (notif.entity_type === 'team_task') {
      setActiveTab('tasks');
      setTasksActiveTab('team');
    } else if (notif.entity_type === 'personal_task') {
      setActiveTab('tasks');
      setTasksActiveTab('personal');
    } else if (notif.entity_type === 'project') {
      setActiveTab('projectManagement');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (changePwForm.newPassword !== changePwForm.confirmPassword) {
      setChangePwError('New passwords do not match.');
      return;
    }
    setChangePwLoading(true);
    setChangePwError('');
    try {
      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email: loginEmail(user!.username),
        password: changePwForm.currentPassword,
      });
      if (verifyError) {
        setChangePwError('Current password is incorrect.');
        return;
      }
      const { error: updateError } = await supabase.auth.updateUser({ password: changePwForm.newPassword });
      if (updateError) throw updateError;
      setShowChangePasswordModal(false);
      setChangePwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      alert('Password changed successfully.');
    } catch (err: any) {
      setChangePwError(err.message || 'An error occurred.');
    } finally {
      setChangePwLoading(false);
    }
  };

  const canAccess = (page: keyof PagePermissions) => {
    if (user?.user_type === 'partner' && page === 'revenue') return true;
    if (!user || !user.permissions) return false;
    let level = user.permissions[page];
    if (level === undefined && page === 'projectManagement') {
      level = user.permissions['projects'];
    }
    return level === 'full' || level === 'edit-hidden';
  };

  const isTabVisible = (page: keyof PagePermissions) => {
    if (!user || !user.permissions) return false;
    if (page === 'dashboard') return !!user.permissions['dashboard'] && user.permissions['dashboard'] !== 'none';
    if (page === 'automations') return user.user_type === 'admin';
    if (page === 'withdrawals') return user.user_type === 'admin';
    if (page === 'myEarnings') return user.user_type === 'partner' || user.user_type === 'team_member';
    if (page === 'tasks') {
      if (user.user_type === 'admin') return true;
      return !!user.permissions['tasks'] && user.permissions['tasks'] !== 'none';
    }
    if (page === 'revenue' && user.user_type === 'partner') return true;
    let level = user.permissions[page];
    if (level === undefined && page === 'projectManagement') {
      level = user.permissions['projects'];
    }
    return level === 'full' || level === 'edit-hidden';
  };

  if (!authChecked) {
    return <div className="min-h-screen bg-gray-50" />;
  }

  if (!user) {
    return (
      <AuthContext.Provider value={{ user, login, logout, canAccess }}>
        <Login />
      </AuthContext.Provider>
    );
  }

  const navigation = [
    { id: 'dashboard', name: 'Dashboard', icon: LayoutDashboard },
    { id: 'aiAdvisor', name: 'AI Advisor', icon: Sparkles },
    { id: 'revenue', name: 'Revenue', icon: TrendingUp },
    { id: 'projects', name: 'Projects', icon: Briefcase },
    { id: 'projectManagement', name: 'Project Mgmt', icon: SquareKanban },
    { id: 'payments', name: 'Payments', icon: CreditCard },
    { id: 'invoices', name: 'Invoices', icon: FileText },
    { id: 'expenses', name: 'Expenses', icon: Receipt },
    { id: 'incomeStreams', name: 'Income Streams', icon: Layers },
    { id: 'tasks', name: 'Tasks', icon: CheckSquare },
    { id: 'team', name: 'Team', icon: Users },
    { id: 'users', name: 'Users', icon: Settings },
    { id: 'monthlyClosing', name: 'Monthly Closing', icon: Calendar },
    { id: 'backup', name: 'Backup & Restore', icon: HardDrive },
    ...(user?.user_type === 'admin' ? [{ id: 'automations', name: 'Automations', icon: Zap }] : []),
    ...(user?.user_type === 'admin' ? [{ id: 'withdrawals', name: 'Withdrawals', icon: Landmark }] : []),
    ...(user?.user_type === 'partner' || user?.user_type === 'team_member' ? [{ id: 'myEarnings', name: 'My Earnings', icon: DollarSign }] : [])
  ];

  // ---- Navigation (data-driven: every item is filtered through isTabVisible; one grouping for desktop and mobile) ----
  const visibleNav = navigation.filter(item => isTabVisible(item.id as keyof PagePermissions));
  const navById = (id: string) => visibleNav.find(item => item.id === id);
  const MOBILE_PRIMARY_IDS = ['dashboard', 'revenue', 'projects', 'payments'];
  // Preferred tabs first; if a user can't see some of them, fill the bar with their next visible pages
  const mobilePrimary = [
    ...MOBILE_PRIMARY_IDS.map(navById).filter(Boolean),
    ...visibleNav.filter(item => !MOBILE_PRIMARY_IDS.includes(item.id)),
  ].slice(0, 4) as typeof navigation;
  const isMoreActive = !mobilePrimary.some(item => item.id === activeTab);
  const NAV_GROUPS: { label: string; ids: string[] }[] = [
    { label: 'Main', ids: ['dashboard', 'revenue', 'projects', 'payments'] },
    { label: 'Money', ids: ['invoices', 'expenses', 'incomeStreams', 'monthlyClosing', 'withdrawals', 'myEarnings'] },
    { label: 'Work', ids: ['projectManagement', 'tasks', 'automations', 'aiAdvisor'] },
    { label: 'People & admin', ids: ['team', 'users', 'backup'] },
  ];
  const groupedIds = NAV_GROUPS.flatMap(g => g.ids);
  const navGroups = [
    ...NAV_GROUPS.map(g => ({ label: g.label, items: g.ids.map(navById).filter(Boolean) as typeof navigation })),
    // Any page added to `navigation` later still shows up automatically
    { label: 'Other', items: visibleNav.filter(item => !groupedIds.includes(item.id)) },
  ].filter(g => g.items.length > 0);
  const goToTab = (id: string) => { setActiveTab(id as keyof PagePermissions); setShowMoreSheet(false); };
  const activePageName = navigation.find(item => item.id === activeTab)?.name ?? 'Dashboard';
  const periodLabel = (() => {
    const fmt = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const iso = (d: Date) => toLocalDateString(d);
    const now = new Date();
    const today = iso(now);
    const monthStart = iso(new Date(now.getFullYear(), now.getMonth(), 1));
    if (!startDate || startDate <= '2020-01-01') return 'All time';
    if (startDate === monthStart && endDate === today) return 'This month';
    if (startDate === iso(new Date(now.getFullYear(), now.getMonth() - 1, 1)) && endDate === iso(new Date(now.getFullYear(), now.getMonth(), 0))) return 'Last month';
    if (startDate === today && endDate === today) return 'Today';
    return `${fmt(startDate)} – ${endDate ? fmt(endDate) : 'Now'}`;
  })();
  const periodRange = (() => {
    if (!startDate || startDate <= '2020-01-01') return '';
    const fmt = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return /–/.test(periodLabel) ? '' : `${fmt(startDate)} – ${endDate ? fmt(endDate) : 'now'}`;
  })();
  const openChangePassword = () => { setShowAccountMenu(false); setShowMoreSheet(false); setChangePwForm({ currentPassword: '', newPassword: '', confirmPassword: '' }); setChangePwError(''); setShowChangePasswordModal(true); };
  const toggleSidebar = () => setSidebarOpen(prev => { try { localStorage.setItem('tz_sidebar_open', prev ? '0' : '1'); } catch {} return !prev; });
  const initials = user.name.trim().split(/\s+/).map(w => w.charAt(0).toUpperCase()).slice(0, 2).join('');

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard': return <Dashboard startDate={startDate} endDate={endDate} onNavigate={goToTab} canOpen={(id) => isTabVisible(id as keyof PagePermissions)} />;
      case 'aiAdvisor': return <AIAdvisorView />;
      case 'revenue': return <RevenueView globalStart={startDate} globalEnd={endDate} currentUser={user} />;
      case 'projects': return <ProjectsView globalStart={startDate} globalEnd={endDate} currentUser={user} onNavigate={goToTab} />;
      case 'projectManagement': return <ProjectManagementView globalStart={startDate} globalEnd={endDate} currentUser={user} />;
      case 'payments': return <PaymentsView globalStart={startDate} globalEnd={endDate} currentUser={user} />;
      case 'expenses': return <ExpensesView globalStart={startDate} globalEnd={endDate} />;
      case 'team': return <TeamView />;
      case 'users': return <UsersView />;
      case 'incomeStreams': return <IncomeStreamsView />;
      case 'monthlyClosing': return <MonthlyClosingView />;
      case 'backup': return <BackupView />;
      case 'automations': return <AutomationsView />;
      case 'withdrawals': return <WithdrawalsView />;
      case 'myEarnings': return <MyEarningsView currentUser={user} globalStart={startDate} globalEnd={endDate} />;
      case 'tasks': return <TasksView currentUser={user} activeTab={tasksActiveTab} onTabChange={setTasksActiveTab} />;
      case 'invoices': return <InvoicesView />;
      default: return <Dashboard startDate={startDate} endDate={endDate} />;
    }
  };

  const unreadBadge = unreadCount > 0 && (
    <span className="absolute top-1 right-1 min-w-[16px] h-4 bg-rose-600 text-white text-[11px] font-semibold rounded-full flex items-center justify-center px-1 leading-none ring-2 ring-white">
      {unreadCount > 99 ? '99+' : unreadCount}
    </span>
  );

  return (
    <AuthContext.Provider value={{ user, login, logout, canAccess }}>
      <div className="flex h-screen bg-gray-50 overflow-hidden">

        {/* Sidebar (Desktop) */}
        <aside className={`hidden md:flex ${sidebarOpen ? 'w-56' : 'w-[60px]'} shrink-0 flex-col bg-gray-50 border-r border-gray-200 transition-[width] duration-200 z-30`}>
          <div className={`h-14 flex items-center gap-2.5 shrink-0 ${sidebarOpen ? 'px-4' : 'justify-center'}`}>
            <div className="w-7 h-7 bg-brand rounded-lg flex items-center justify-center font-semibold text-white shrink-0 text-sm">T</div>
            {sidebarOpen && <span className="text-[15px] font-semibold tracking-tight text-gray-900 truncate">Taskronize</span>}
          </div>

          <nav aria-label="Pages" className={`flex-1 overflow-y-auto overflow-x-hidden pb-3 ${sidebarOpen ? 'px-2.5' : 'px-2'}`}>
            {navGroups.map((group, gi) => (
              <div key={group.label} className={gi > 0 ? 'mt-4' : 'mt-1'}>
                {gi > 0 && (sidebarOpen
                  ? <h2 className="px-2.5 mb-1 text-xs font-medium text-gray-500">{group.label}</h2>
                  : <div className="mx-2 mb-2 border-t border-gray-200" />)}
                <ul className="space-y-px">
                  {group.items.map(item => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    return (
                      <li key={item.id}>
                        <button
                          onClick={() => setActiveTab(item.id as keyof PagePermissions)}
                          title={sidebarOpen ? undefined : item.name}
                          aria-label={sidebarOpen ? undefined : item.name}
                          aria-current={isActive ? 'page' : undefined}
                          className={`w-full h-8 flex items-center gap-2.5 rounded-lg text-sm transition-colors ${sidebarOpen ? 'px-2.5' : 'justify-center'} ${
                            isActive ? 'bg-white text-gray-900 font-medium shadow-sm ring-1 ring-gray-200' : 'text-gray-600 hover:bg-gray-200/60 hover:text-gray-900'
                          }`}
                        >
                          <Icon size={16} strokeWidth={isActive ? 2.25 : 1.75} className={`shrink-0 ${isActive ? 'text-ink-600' : 'text-gray-500'}`} />
                          {sidebarOpen && <span className="truncate">{item.name}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>

          <div className={`shrink-0 border-t border-gray-200 p-2 ${sidebarOpen ? '' : 'flex justify-center'}`}>
            <button
              onClick={toggleSidebar}
              aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
              title={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
              className={`h-8 flex items-center gap-2.5 rounded-lg text-sm text-gray-500 hover:bg-gray-200/60 hover:text-gray-900 ${sidebarOpen ? 'w-full px-2.5' : 'w-8 justify-center'}`}
            >
              {sidebarOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
              {sidebarOpen && <span>Collapse</span>}
            </button>
          </div>
        </aside>

        <div className="flex-1 flex flex-col min-w-0">
          {/* Mobile Header */}
          <header className="md:hidden bg-white px-4 h-14 flex items-center justify-between gap-3 border-b border-gray-200 z-40 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 bg-brand rounded-lg flex items-center justify-center font-semibold text-white shrink-0 text-sm">T</div>
              <h1 className="text-[17px] font-semibold tracking-tight text-gray-900 truncate">{activePageName}</h1>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() => setShowDateModal(true)}
                aria-label="Change period"
                className="h-9 px-3 flex items-center gap-1.5 bg-gray-100 rounded-full text-[13px] font-medium text-gray-800"
              >
                <Calendar size={15} className="text-ink-600" />
                <span className="max-w-[120px] truncate">{periodLabel}</span>
                <ChevronDown size={14} className="text-gray-500" />
              </button>
              <button
                ref={mobileBellRef}
                onClick={handleBellClick}
                aria-label="Notifications"
                className="relative w-10 h-10 flex items-center justify-center text-gray-600 rounded-lg"
              >
                <Bell size={20} />
                {unreadBadge}
              </button>
            </div>
          </header>

          {/* Top bar (Desktop) */}
          <header className="hidden md:flex h-14 shrink-0 items-center gap-3 px-6 bg-white border-b border-gray-200 z-20">
            <h1 className="text-base font-semibold text-gray-900 truncate">{activePageName}</h1>
            <div className="ml-auto flex items-center gap-1.5">
              <div className="relative no-print" ref={periodRef}>
                <button
                  onClick={() => setShowPeriodPopover(v => !v)}
                  aria-expanded={showPeriodPopover}
                  aria-haspopup="dialog"
                  className={`h-9 pl-3 pr-2.5 flex items-center gap-2 rounded-lg border text-sm transition-colors ${showPeriodPopover ? 'border-ink-300 bg-ink-50' : 'border-gray-200 hover:bg-gray-50'}`}
                >
                  <Calendar size={15} className="text-gray-500" />
                  <span className="font-medium text-gray-900">{periodLabel}</span>
                  {periodRange && <span className="text-gray-500">{periodRange}</span>}
                  <ChevronDown size={14} className="text-gray-400" />
                </button>
                {showPeriodPopover && (
                  <div role="dialog" aria-label="Period" className="absolute right-0 top-full mt-1.5 w-72 bg-white rounded-xl border border-gray-200 shadow-xl p-3 z-50">
                    <DateShortcuts
                      startDate={startDate}
                      endDate={endDate}
                      onStartDateChange={setStartDate}
                      onEndDateChange={setEndDate}
                      onShortcutSelect={(start, end) => { setStartDate(start); setEndDate(end); setShowPeriodPopover(false); }}
                    />
                  </div>
                )}
              </div>
              <button
                ref={bellRef}
                onClick={handleBellClick}
                aria-label="Notifications"
                className="relative w-9 h-9 flex items-center justify-center text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-lg"
              >
                <Bell size={18} />
                {unreadBadge}
              </button>
              <div className="relative" ref={accountRef}>
                <button
                  onClick={() => setShowAccountMenu(v => !v)}
                  aria-expanded={showAccountMenu}
                  aria-haspopup="menu"
                  aria-label="Account"
                  className="h-9 pl-1 pr-2 flex items-center gap-2 rounded-lg hover:bg-gray-100"
                >
                  <span className="w-7 h-7 rounded-full bg-ink-100 text-ink-700 text-xs font-semibold flex items-center justify-center">{initials}</span>
                  <span className="text-sm font-medium text-gray-900 max-w-[140px] truncate">{user.name}</span>
                  <ChevronDown size={14} className="text-gray-400" />
                </button>
                {showAccountMenu && (
                  <div role="menu" className="absolute right-0 top-full mt-1.5 w-56 bg-white rounded-xl border border-gray-200 shadow-xl py-1.5 z-50">
                    <div className="px-3 py-2 border-b border-gray-100 mb-1">
                      <p className="text-sm font-medium text-gray-900 truncate">{user.name}</p>
                      <p className="text-xs text-gray-500 truncate">@{user.username}</p>
                    </div>
                    <button role="menuitem" onClick={openChangePassword} className="w-full h-9 px-3 flex items-center gap-2.5 text-sm text-gray-700 hover:bg-gray-50">
                      <Lock size={15} className="text-gray-500" /> Change password
                    </button>
                    <button role="menuitem" onClick={() => { setShowAccountMenu(false); logout(); }} className="w-full h-9 px-3 flex items-center gap-2.5 text-sm text-rose-700 hover:bg-rose-50">
                      <LogOut size={15} /> Sign out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Main Content Area */}
          <main className="flex-1 flex flex-col min-h-0 bg-white relative">
            <OverdueTicker currentUser={user} />
            <div className="flex-1 overflow-y-auto overflow-x-hidden px-4 py-4 md:px-6 md:py-5 pb-24 md:pb-8">
              <div className="max-w-[1600px] mx-auto">
                {renderContent()}
              </div>
            </div>
          </main>
        </div>

        {/* Bottom Navigation (Mobile) */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-1 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] grid grid-cols-5 z-40">
          {mobilePrimary.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => goToTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-1 min-h-[48px] rounded-lg ${isActive ? 'text-ink-600' : 'text-gray-500'}`}
              >
                <Icon size={22} strokeWidth={isActive ? 2.25 : 1.75} />
                <span className={`text-[11px] leading-none ${isActive ? 'font-semibold' : 'font-medium'}`}>{item.id === 'dashboard' ? 'Home' : item.name}</span>
              </button>
            );
          })}
          <button
            onClick={() => setShowMoreSheet(true)}
            className={`flex flex-col items-center justify-center gap-1 min-h-[48px] rounded-lg ${isMoreActive || showMoreSheet ? 'text-ink-600' : 'text-gray-500'}`}
          >
            <Menu size={22} strokeWidth={isMoreActive ? 2.25 : 1.75} />
            <span className={`text-[11px] leading-none ${isMoreActive ? 'font-semibold' : 'font-medium'}`}>More</span>
          </button>
        </nav>

        {/* More sheet (Mobile) — every page the user can access */}
        {showMoreSheet && (
          <div className="md:hidden fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="All pages">
            <button aria-label="Close" className="absolute inset-0 bg-gray-900/45" onClick={() => setShowMoreSheet(false)} />
            <div className="absolute left-0 right-0 bottom-0 max-h-[88vh] overflow-y-auto bg-white rounded-t-2xl px-4 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
              <div className="mx-auto w-10 h-1.5 rounded-full bg-gray-300" />
              <div className="flex items-center justify-between py-3">
                <h2 className="text-lg font-semibold text-gray-900">All pages</h2>
                <button aria-label="Close" onClick={() => setShowMoreSheet(false)} className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center text-gray-600">
                  <X size={18} />
                </button>
              </div>
              <div className="space-y-4">
                {navGroups.map(group => (
                  <div key={group.label}>
                    <h3 className="text-xs font-medium text-gray-500 mb-2">{group.label}</h3>
                    <div className="grid grid-cols-4 gap-2">
                      {group.items.map(item => {
                        const Icon = item.icon;
                        const isActive = activeTab === item.id;
                        return (
                          <button
                            key={item.id}
                            onClick={() => goToTab(item.id)}
                            className={`min-h-[76px] rounded-xl flex flex-col items-center justify-center gap-1.5 px-1 text-center text-xs font-medium ${isActive ? 'bg-ink-600 text-white' : 'bg-gray-50 text-gray-900'}`}
                          >
                            <Icon size={22} strokeWidth={1.75} className={isActive ? 'text-white' : 'text-ink-600'} />
                            <span className="leading-tight">{item.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 pt-2 border-t border-gray-100">
                <button onClick={openChangePassword} className="w-full h-12 flex items-center gap-3 text-[15px] font-medium text-gray-900">
                  <Lock size={18} className="text-gray-500" /> Change password
                </button>
                <button onClick={() => { setShowMoreSheet(false); logout(); }} className="w-full h-12 flex items-center gap-3 text-[15px] font-medium text-rose-700">
                  <LogOut size={18} /> Sign out
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Date Filter Modal - Fixed Clipping Issue */}
      <Modal 
        title="Period Selection" 
        isOpen={showDateModal} 
        onClose={() => setShowDateModal(false)}
        showSaveButton={false}
        maxWidth="max-w-xs"
      >
        <div className="pb-4">
          <DateShortcuts 
            startDate={startDate} 
            endDate={endDate} 
            onStartDateChange={setStartDate} 
            onEndDateChange={setEndDate} 
            onShortcutSelect={(start, end) => { 
              setStartDate(start); 
              setEndDate(end); 
              setShowDateModal(false); 
            }} 
          />
        </div>
      </Modal>

      {/* Notification Dropdown */}
      {showNotifDropdown && (
        <NotificationDropdown
          ref={notifDropdownRef}
          notifications={notifications}
          unreadCount={unreadCount}
          position={dropdownPos}
          currentUser={user}
          notifAllUsers={notifAllUsers}
          notifAdminUserId={notifAdminUserId}
          onAdminUserChange={setNotifAdminUserId}
          onMarkAllRead={handleMarkAllRead}
          onNotifClick={handleNotifClick}
        />
      )}

      {showChangePasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40">
          <div className="bg-white w-full max-w-md rounded-xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-semibold text-gray-900">Change password</h3>
              </div>
              <button onClick={() => setShowChangePasswordModal(false)} aria-label="Close" className="w-8 h-8 flex items-center justify-center text-gray-500 hover:bg-gray-100 rounded-lg"><X size={18} /></button>
            </div>
            <form onSubmit={handleChangePassword} className="p-6 space-y-4">
              {changePwError && (
                <div className="bg-red-50 text-red-600 px-3 py-2.5 rounded-lg text-sm border border-red-100">{changePwError}</div>
              )}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Current password</label>
                <input type="password" required value={changePwForm.currentPassword} onChange={e => setChangePwForm({ ...changePwForm, currentPassword: e.target.value })} className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm outline-none focus:border-ink-500 focus:ring-2 focus:ring-ink-100" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">New password</label>
                <input type="password" required value={changePwForm.newPassword} onChange={e => setChangePwForm({ ...changePwForm, newPassword: e.target.value })} className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm outline-none focus:border-ink-500 focus:ring-2 focus:ring-ink-100" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Confirm new password</label>
                <input type="password" required value={changePwForm.confirmPassword} onChange={e => setChangePwForm({ ...changePwForm, confirmPassword: e.target.value })} className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm outline-none focus:border-ink-500 focus:ring-2 focus:ring-ink-100" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowChangePasswordModal(false)} className="h-9 px-4 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-100">Cancel</button>
                <button type="submit" disabled={changePwLoading} className="h-9 px-4 rounded-lg bg-ink-600 text-white text-sm font-medium hover:bg-ink-700 disabled:opacity-60">
                  {changePwLoading ? 'Saving…' : 'Update password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AuthContext.Provider>
  );
};

export default App;
