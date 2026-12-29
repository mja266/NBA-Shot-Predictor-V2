// Zero-dependency preflight for the public dashboard. Run from repository root.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const web = path.join(__dirname, 'dist');
for (const page of ['index.html', 'classic.html']) {
  const text = fs.readFileSync(path.join(web, page), 'utf8');
  for(const [,file] of text.matchAll(/(?:href|src)="([^"]+)"/g)){
    assert(fs.statSync(path.join(web,file)).isFile(),file);
  }
}
for (const file of ['engine.js','app.js','data.js']) {
  execFileSync(process.execPath,['--check',path.join(web,file)]);
}
const engine = require('./dist/engine.js');
const payload = fs.readFileSync(path.join(web,'data.js'),'utf8').split("'")[1];
const data = JSON.parse(zlib.gunzipSync(Buffer.from(payload,'base64')));
engine.init(data);
assert.equal(data.players.length,564);
assert.equal(data.teams.length,30);
assert.equal(data.records.length,183717);
for(let i=0;i<data.players.length;i++){
  const shot = engine.shot(i,44,22,4,120);
  assert(shot.p>=0 && shot.p<=1 && shot.value===3 && shot.ep===3*shot.p);
}
const steph = engine.shot(data.ids.indexOf(201939),44,22,4,120);
assert(Math.abs(steph.p-0.3769421174407789)<1e-8);
console.log('Ready: both pages, 564 players, 30 teams, 183717 shots and sample prediction verified.');
