import { useState } from 'react';
import { scan, saveHealth, type Preview } from './appleHealth';
import { supabase } from '../supabase/supabase';

export function AppleHealthImport({userId}:{userId?:string}) {
  const [ready,setReady]=useState<{file:File; counts:Preview}>();
  const [phase,setPhase]=useState('');
  const [percent,setPercent]=useState(0);
  const [message,setMessage]=useState('');
  const counts=ready?.counts;
  async function preview(file:File) {
    setReady(undefined);
    setMessage('');
    if(!/\.xml$/i.test(file.name)) {
      setMessage('Unzip the Apple Health export first, then choose export.xml.');
      return;
    }
    setPhase('Reading on this device');
    setPercent(0);
    try {
      const counts=await scan(file,undefined,setPercent);
      setReady({file,counts});
      if(!counts.quantity && !counts.sleep && !counts.workout) setMessage('No supported records found.');
    } catch {
      setMessage('Could not read this file. Choose an intact Apple Health export.xml. Nothing was sent.');
    } finally { setPhase(''); }
  }
  async function save(){
    if(!ready || !supabase || !userId || phase) return;
    setPhase('Saving to Supabase');
    setPercent(0);
    setMessage('');
    try {
      const {inserted,duplicates}=await saveHealth(supabase,userId,ready.file,setPercent);
      setReady(undefined);
      setMessage('Saved '+inserted.toLocaleString()+' new records. Skipped '+duplicates.toLocaleString()+' duplicates.');
    } catch {
      setMessage('Import incomplete. Earlier batches may be saved. Check your connection, sign-in and health table setup, then retry the same file to skip saved records.');
    } finally { setPhase(''); }
  }
  return <section className="panel">
    <div className="section-head"><h2>Apple Health</h2></div>
    <p>Unzip your Apple Health export and select <strong>export.xml</strong> for a private preview on this device.</p>
    <label className="secondary-btn" style={{position:'relative',overflow:'hidden'}}>
      Choose XML file
      <input type="file" accept=".xml" disabled={!!phase} style={{position:'absolute',inset:0,opacity:0,width:'100%',cursor:'pointer'}}
        onChange={e=>{const file=e.target.files?.[0]; e.target.value=''; if(file) void preview(file)}}/>
    </label>
    <div role="status">
      {phase && <p>{phase} · {percent}%</p>}
      {counts && <p>{counts.quantity.toLocaleString()} measurements · {counts.sleep.toLocaleString()} sleep intervals · {counts.workout.toLocaleString()} workouts · {counts.skipped.toLocaleString()} unsupported or invalid</p>}
      {message && <p>{message}</p>}
    </div>
    {counts && counts.quantity+counts.sleep+counts.workout>0 && <>
      <p className="muted">Import sends supported records, timestamps and source names to your Supabase account. The XML stays on this device. Dashboard backups exclude these records.</p>
      {userId && supabase ? <button className="primary-btn" disabled={!!phase} onClick={save}>Import to Supabase</button> : <p>Sign in to a cloud-enabled dashboard to save.</p>}
    </>}
    {ready && !phase && <button type="button" className="secondary-btn" onClick={()=>{setReady(undefined);setMessage('')}}>Clear preview</button>}
  </section>;
}
