// Read only. Never emit records, dates, values, filenames or source names.
import {openAsBlob} from 'node:fs';
import {SaxesParser} from 'saxes';
import {scan} from '../src/appleHealth.ts';

async function check(path) {
  const file=await openAsBlob(path);
  const parser=new SaxesParser({xmlns:false});
  const counts=new Map();
  let depth=0, matching=0, nested=0, accepted=0;
  const isMFP=s=>/^my\s*fitness\s*pal$/i.test(s?.trim() ?? '');
  parser.on('doctype',d=>{
    if (/<!ENTITY|\b(SYSTEM|PUBLIC)\s+["']/i.test(d)) throw Error();
  });
  parser.on('opentag',tag=>{
    if (++depth===1 && tag.name!=='HealthData') throw Error();
    if(tag.name!=='Record' || !isMFP(tag.attributes.sourceName)) return;
    if(depth===2) matching++;
    else nested++;
  });
  parser.on('closetag',()=>{depth--});
  for await (const chunk of file.stream().pipeThrough(new TextDecoderStream('utf-8',{fatal:true}))) parser.write(chunk);
  parser.close();
  await scan(file,async rows=>{
    for(const r of rows){
      if(r.kind!=='quantity' || !isMFP(r.source)) continue;
      accepted++;
      counts.set(r.label,(counts.get(r.label)??0)+1);
    }
  });
  console.log({matching,nested,acceptedQuantities:accepted,byMetric:Object.fromEntries(counts)});
  if(!accepted) process.exitCode=2;
}
check(process.argv[2]).catch(()=>{console.error('Could not check the file. Choose a readable, unzipped Apple Health export.xml.');process.exitCode=1;});
