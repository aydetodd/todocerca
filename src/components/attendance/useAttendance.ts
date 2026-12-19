import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { getHermosilloToday } from '@/lib/utils';
import type { AttendanceRole, AttendanceSnapshot } from '@/lib/attendance';
export type AttendanceCompany = {id:string;name:string;role:AttendanceRole;status:'active'|'pending'|'reset'};
const ZERO_UUID='00000000-0000-0000-0000-000000000000';
export async function attendanceCommand(company:string|null,operation:string,payload:Record<string,unknown>={},key: string=crypto.randomUUID()) {
 const {data,error}=await supabase.rpc('attendance_command',{_company:company??ZERO_UUID,_operation:operation,_payload:payload as import('@/integrations/supabase/types').Json,_key:key});
 if(error)throw error; return data as Record<string,unknown>;
}
export function useAttendance() {
 const {user,loading:authLoading}=useAuth();
 const [companies,setCompanies]=useState<AttendanceCompany[]>([]);
 const [company,setCompany]=useState(''); const [snapshot,setSnapshot]=useState<AttendanceSnapshot|null>(null);
 const [error,setError]=useState(''); const [loading,setLoading]=useState(true);
 const generation=useRef(0);const selected=useRef(company);selected.current=company;
 const clear = useCallback(()=>{generation.current++;setSnapshot(null);setError('Tu acceso a esta empresa terminó.');},[]);
 const directory = useCallback(async()=>{
  if(!user){setCompanies([]);setCompany('');setSnapshot(null);setLoading(false);return;}
  const {data,error:err}=await supabase.rpc('attendance_directory');
  if(err){setError('No se pudo consultar tu acceso. Reintenta.');setLoading(false);return;}
  const list=(data??[]) as AttendanceCompany[];setCompanies(list);
  const current=selected.current;
  if(current && !list.some(c=>c.id===current&&c.status==='active')){clear();setCompany('');}
  if(!current && list.some(c=>c.status==='active')){const requested=new URLSearchParams(window.location.search).get('attendance_company');setCompany(list.find(c=>c.id===requested&&c.status==='active')?.id??list.find(c=>c.status==='active')?.id??'');}
  setLoading(false);
 },[user,clear]);
 const refresh = useCallback(async()=>{
  if(!company||!user)return;const id=++generation.current;
  const {data,error:err}=await supabase.rpc('attendance_snapshot',{_company:company,_day:getHermosilloToday()});
  if(id!==generation.current)return;
  if(err){setSnapshot(null);setError(err.code==='42501'?'Tu acceso a esta empresa terminó.':'No se pudieron actualizar los datos. Reintenta.');return;}
  setSnapshot(data as AttendanceSnapshot);setError('');
 },[company,user]);
 useEffect(()=>{void directory();},[directory]);
 useEffect(()=>{setSnapshot(null);void refresh();},[refresh]);
 useEffect(()=>{
  if(!user)return;
  const ch=supabase.channel(`attendance-access-${user.id}-${Math.random().toString(36).slice(2)}`)
   .on('postgres_changes',{event:'*',schema:'public',table:'attendance_members',filter:`user_id=eq.${user.id}`},payload=>{
    const row=payload.new as {company_id?:string;status?:string};
    if(row.company_id===selected.current&&row.status!=='active')clear();void directory();
   }).subscribe();
  const resume=()=>{if(document.visibilityState==='visible'){void directory();void refresh();}};
  const offline=()=>{generation.current++;setSnapshot(null);setError('Sin conexión. Los datos de la empresa se ocultaron hasta recuperar el acceso.');};
  const online=()=>{void directory();void refresh();};
  document.addEventListener('visibilitychange',resume);window.addEventListener('pageshow',resume);
  window.addEventListener('offline',offline);window.addEventListener('online',online);
  return()=>{generation.current++;void supabase.removeChannel(ch);document.removeEventListener('visibilitychange',resume);window.removeEventListener('pageshow',resume);window.removeEventListener('offline',offline);window.removeEventListener('online',online);};
 },[user,directory,refresh,clear]);
 useEffect(()=>{
  if(!company||!user)return;
  const ch=supabase.channel(`attendance-company-${company}-${Math.random().toString(36).slice(2)}`).on('postgres_changes',{event:'UPDATE',schema:'public',table:'attendance_companies',filter:`id=eq.${company}`},()=>void refresh()).subscribe();
  return()=>{generation.current++;void supabase.removeChannel(ch);};
 },[company,user,refresh]);
 return {user,authLoading,companies,company,setCompany,snapshot,loading,error,setError,directory,refresh,clear};
}
