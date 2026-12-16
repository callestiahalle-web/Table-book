// Input: the two indexed Open Food Facts gzip exports. No personal data.
import { readFileSync as read, writeFileSync as write, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
const [dir,version]=process.argv.slice(2);
assert(dir && /^\d{8}$/.test(version),'node scripts/pack-barcodes.mjs <export directory> YYYYMMDD');
const json=file=>JSON.parse(read(join(dir,file)));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const folder='catalog/'+version;
mkdirSync(folder,{recursive:true});
const manifest={version,flags:json('flags.json').notes,bytes:0,rows:0};
for (const name of ['products','review']) {
  const blocks=json(name==='products'?'blocks.json':'review-blocks.json');
  const bytes=read(join(dir,name+'.jsonl.gz'));
  const shards=manifest[name]=[];
  let count=0,offset=0;
  for(let i=0;i<blocks.length;i+=16){
    const group=blocks.slice(i,i+16),start=offset;
    for(const [code,pos,length,hash] of group){
      assert.equal(offset,pos);
      const slice=bytes.subarray(pos,pos+length);
      assert.equal(sha(slice),hash);
      const lines=gunzipSync(slice).toString().trimEnd().split('\n');
      assert.equal(JSON.parse(lines[0])[0],code);
      count+=lines.length;
      offset+=length;
    }
    const shard=bytes.subarray(start,offset),hash=sha(shard);
    write(join(folder,hash.slice(0,20)+'.bin'),shard);
    shards.push([group[0][0],hash,group.map(([code,,len])=>[code,len])]);
  }
  assert.equal(offset,bytes.length);
  assert.equal(count,json('sizes.json')[name].rows);
  manifest.bytes+=offset;manifest.rows+=count;
}
write('data/barcodes.json',JSON.stringify(manifest));
console.log(manifest.rows,manifest.bytes);

