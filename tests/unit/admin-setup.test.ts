import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {parseEnv} from 'node:util';
import {pathToFileURL} from 'node:url';
import {describe,it,expect} from 'vitest';
import {createAdminStore} from '../../apps/server/src/admin/store.js';
import {loadAdminConfig} from '../../apps/server/src/config/admin.js';
import {hashAdminPassword,verifyAdminPassword,digest} from '../../apps/server/src/admin/security.js';

describe('owner account setup',()=>{
 it('accepts an ID, preserves unrelated settings and content, and revokes old sessions on explicit reset',async()=>{
  const directory=await mkdtemp(join(tmpdir(),'dallabusan-owner-setup-'));
  const script=resolve('scripts/admin-setup.ts'),tsx=pathToFileURL(resolve('node_modules/tsx/dist/loader.mjs')).href;
  const run=(args:string[],input='')=>spawnSync(process.execPath,['--import',tsx,script,...args],{cwd:directory,input,encoding:'utf8',timeout:15000});
  const password='setup-test-password-only',changed='changed-test-password-only';
  try{
   await writeFile(join(directory,'.env'),'EXISTING_API_SETTING=keep-this-value\nADMIN_ALLOWED_ORIGINS=http://127.0.0.1:4320\n');
   const first=run(['--username','test-owner','--password-stdin'],password+'\n');
   expect(first.status,first.stderr).toBe(0);expect(first.stdout).not.toContain(password);
   const before=await readFile(join(directory,'.env'),'utf8'),settings=parseEnv(before);
   expect(settings.EXISTING_API_SETTING).toBe('keep-this-value');expect(settings.ADMIN_USERNAME).toBe('test-owner');
   expect(settings.ADMIN_ALLOWED_ORIGINS).toBe('http://127.0.0.1:4320');
   expect(before).not.toContain(password);expect(await verifyAdminPassword(password,settings.ADMIN_PASSWORD_HASH??'')).toBe(true);
   const store=createAdminStore(join(directory,'var/admin'));store.newSession(digest('previous-session'),Date.now());
   store.save(store.state().document,0);store.close();
   expect(run([]).status).toBe(0);expect(await readFile(join(directory,'.env'),'utf8')).toBe(before);
   const reset=run(['--username','replacement-owner','--password-stdin','--reset-credentials'],changed+'\r\n');
   expect(reset.status,reset.stderr).toBe(0);const after=parseEnv(await readFile(join(directory,'.env'),'utf8'));
   expect(after.ADMIN_USERNAME).toBe('replacement-owner');expect(after.ADMIN_SESSION_SECRET).not.toBe(settings.ADMIN_SESSION_SECRET);
   expect(after.EXISTING_API_SETTING).toBe('keep-this-value');expect(await verifyAdminPassword(changed,after.ADMIN_PASSWORD_HASH??'')).toBe(true);
   const reopened=createAdminStore(join(directory,'var/admin'));
   try{expect(reopened.state().revision).toBe(1);expect(reopened.session(digest('previous-session'),Date.now())).toBe(false);}finally{reopened.close();}
   const configured=await readFile(join(directory,'.env'),'utf8');
   expect(run(['--username','bad id','--password-stdin','--reset-credentials'],changed).status).not.toBe(0);
   expect(await readFile(join(directory,'.env'),'utf8')).toBe(configured);
  }finally{await rm(directory,{recursive:true,force:true});}
 },20000);
 it('retains legacy password-only configuration and disables malformed account IDs',async()=>{
  const source={ADMIN_ENABLED:'true',ADMIN_PASSWORD_HASH:await hashAdminPassword('legacy-test-password'),ADMIN_SESSION_SECRET:'d'.repeat(64),ADMIN_ALLOWED_ORIGINS:'http://localhost:3001'};
  expect(loadAdminConfig(false,source).enabled).toBe(true);
  expect(loadAdminConfig(false,{...source,ADMIN_USERNAME:'bad id'}).enabled).toBe(false);
  expect(loadAdminConfig(false,{...source,ADMIN_USERNAME:'test-owner'}).enabled).toBe(true);
 });
});
