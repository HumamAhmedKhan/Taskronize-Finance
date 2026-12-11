import { todayLocal } from '../utils/dates';
import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { User } from '../types';
import { AlertTriangle } from 'lucide-react';

interface Props {
  currentUser: User;
}

const OverdueTicker: React.FC<Props> = ({ currentUser }) => {
  const [titles, setTitles] = useState<string[]>([]);

  useEffect(() => {
    const today = todayLocal();

    const fetchOverdue = async () => {
      const { data: personalData } = await supabase
        .from('personal_tasks')
        .select('title, completed, due_date')
        .eq('user_id', currentUser.id);

      const personal = (personalData || [])
        .filter((t: any) => !t.completed && t.due_date && t.due_date < today)
        .map((t: any) => t.title as string);

      let team: string[] = [];
      if (currentUser.team_member_id) {
        const { data: teamData } = await supabase
          .from('team_task_assignees')
          .select('team_tasks(title, due_date, completed, status)')
          .eq('team_member_id', currentUser.team_member_id);

        team = (teamData || [])
          .map((r: any) => r.team_tasks)
          .filter(
            (t: any) =>
              t &&
              !t.completed &&
              t.status !== 'completed' &&
              t.due_date &&
              t.due_date < today
          )
          .map((t: any) => t.title as string);
      }

      setTitles([...personal, ...team]);
    };

    fetchOverdue();

    // Re-evaluate whenever a personal task changes (e.g. marked complete)
    const channel = supabase
      .channel('overdue-ticker')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'personal_tasks', filter: `user_id=eq.${currentUser.id}` },
        () => fetchOverdue()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'team_tasks' },
        () => fetchOverdue()
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [currentUser.id, currentUser.team_member_id]);

  if (titles.length === 0) return null;

  // Scroll only when the list is too long to read at a glance
  const segment = titles.join('     •     ');
  const scrolls = segment.length > 90;
  const content = scrolls ? `${segment}     •     ${segment}` : segment;

  return (
    <div className="flex items-stretch bg-rose-50 text-rose-800 text-xs h-8 overflow-hidden shrink-0 border-b border-rose-100">
      <div className="flex items-center gap-1.5 pl-4 md:pl-6 pr-3 bg-rose-50 shrink-0 z-10 font-semibold">
        <AlertTriangle size={13} className="text-rose-600" />
        <span className="whitespace-nowrap">{titles.length} overdue {titles.length === 1 ? 'task' : 'tasks'}</span>
      </div>
      <div className="flex-1 overflow-hidden flex items-center" title={titles.join(', ')}>
        <span className={scrolls ? 'animate-ticker whitespace-pre' : 'truncate whitespace-pre'}>
          {content}
        </span>
      </div>
    </div>
  );
};

export default OverdueTicker;
