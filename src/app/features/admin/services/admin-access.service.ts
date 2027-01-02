import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { CanActivateFn, Router } from '@angular/router';
import { firstValueFrom, throwError, timeout } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { environment } from '../../../../environments/environment';

export const actions = ['read','insert','update','delete'] as const;
export type Operation = typeof actions[number];
export type Grant = Record<Operation, boolean | null> & {menuId: number};
export interface Menu {id: number; caption: string}
export interface Supervisor {id: number; fullName: string}
const base = environment.apiBase + '/api/';
const endpoint = base + 'UsersPermissions';
export const contentIds: Record<string, number> = {clients:3, services:4, reviews:15, slides:16};
const routes: Record<string, number> = {
  brands:1, categories:2, 'home-settings':5, orders:6, programs:7, team:8, packages:9,
  users:10, permissions:11, 'working-hours':12, articles:13, products:14,
  'contact-messages':17, 'demo-requests':18, payments:19
};
const resources: Record<string, number> = {
  brands:1, categories:2, clients:3, currentservices:4, homesettings:5, orders:6,
  ourprograms:7, programphotos:7, programfeatures:7, programactivities:7, ourteams:8,
  packages:9, users:10, usersaddress:10, userspermissions:11, workinghours:12,
  article:13, articlephoto:13, products:14, productimages:14, reviews:15,
  landsectionphotos:16, contactus:17, demorequests:18, payments:19, productrating:11
};

function positive(value: unknown) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0) throw Error('Invalid identifier');
  return value;
}
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object') throw Error('Invalid permissions response');
  return value as Record<string, unknown>;
}
function list(raw: unknown, userId?: number) {
  const root = object(raw);
  const data = object(root['result'] ?? root['data'] ?? root);
  for (const r of [root, data]) {
    if (r['success'] === false || r['isSuccess'] === false ||
        (userId && r['userId'] != null && r['userId'] !== userId)) throw Error('Invalid permissions response');
  }
  const items = data['perms'] ?? data['permissions'] ?? data['items'] ?? data;
  if (!Array.isArray(items)) throw Error('Expected permission list');
  const seen = new Set<number>();
  return items.map(item => {
    const row = object(item);
    if (userId && row['userId'] != null && row['userId'] !== userId) throw Error('Unexpected owner');
    const id = positive(userId ? row['menuId'] : row['id']);
    if (seen.has(id)) throw Error('Duplicate permission key');
    seen.add(id);
    return {id, row};
  });
}
export function parseGrants(raw: unknown, userId: number): Grant[] {
  return list(raw, positive(userId)).map(({id, row}) => {
    for (const key of actions) {
      if (!(key in row) || (row[key] !== null && typeof row[key] !== 'boolean')) throw Error('Unknown permission format');
    }
    return {menuId:id, read:row['read'], insert:row['insert'],
      update:row['update'], delete:row['delete']} as Grant;
  });
}
// Effective visibility is derived without rewriting the stored read flag.
export function canView(row: Grant) {
  return actions.some(key => row[key] === true);
}
export function allowed(grants: Grant[], menu: number, op: Operation = 'read') {
  return menu !== 11 && grants.some(g => g.menuId === menu && (op === 'read' ? canView(g) : g[op] === true));
}

@Injectable({providedIn:'root'})
export class AdminAccess {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  readonly superAdmin = computed(() => this.auth.isAdmin() && this.auth.currentUser()?.isAdmin === true);
  private state = signal<{token: string; id: number; grants: Grant[]} | null>(null);
  readonly failed = signal(false);
  private pending?: {token:string; task:Promise<void>};

  can(menu: number, op: Operation = 'read'): boolean {
    if (!this.auth.isAdmin()) return false;
    if (this.superAdmin()) return true;
    const state = this.state();
    return !!state && state.token === this.auth.currentUser()?.token && state.id === this.auth.getCurrentUserId()
      && allowed(state.grants, menu, op);
  }
  content() { return Object.values(contentIds).some(id => this.can(id)); }

  async ensure(force = false) {
    const token = this.auth.currentUser()?.token;
    const id = this.auth.getCurrentUserId();
    if (!token || !id || !this.auth.isAdmin() || this.superAdmin()) return;
    if (this.pending?.token === token) return this.pending.task;
    if (!force && this.state()?.token === token && this.state()?.id === id) return;
    this.state.set(null);
    this.failed.set(false);
    const task = this.permissions(id).then(grants => {
      if (this.auth.currentUser()?.token === token) this.state.set({id, token, grants});
    }).catch(() => {
      if (this.auth.currentUser()?.token === token) this.failed.set(true);
    }).finally(() => { if (this.pending?.token === token) this.pending = undefined; });
    this.pending = {token, task};
    return task;
  }

  route(url: string) {
    const [section, ...rest] = url.split(/[?#]/)[0].split('/').slice(2).map(x => x.split(';')[0]);
    if (!section) return true;
    if (section === 'home-content' && !rest[0]) return this.content();
    const menu = section === 'home-content' ? contentIds[rest[0]] :
      section === 'categories' && rest[1] === 'products' ? 14 : routes[section];
    const action = rest.at(-1);
    return !!menu && this.can(menu, action === 'new' ? 'insert' : action === 'edit' ? 'update' : 'read');
  }

  private async get(path: string) {
    return firstValueFrom(this.http.get<unknown>(endpoint + path, {cache:'no-store'}).pipe(timeout(15000)));
  }
  async permissions(id: number) {
    if (!this.superAdmin() && id !== this.auth.getCurrentUserId()) throw Error('Forbidden');
    return parseGrants(await this.get('?UserId=' + positive(id)), id);
  }
  async directory() {
    if (!this.superAdmin()) throw Error('Forbidden');
    const [admins, menus] = await Promise.all([this.get('/GetAllAdmin'), this.get('/GetAllPermission')]);
    const people = list(admins).filter(({id,row}) => id !== this.auth.getCurrentUserId() && row['isAdmin'] !== true)
      .map(({id,row}) => ({id,fullName:String(row['fullName'] || 'مشرف')}));
    const sections = list(menus).map(({id,row}) => {
      if (typeof row['caption'] !== 'string' || !row['caption'].trim()) throw Error('Missing caption');
      return {id,caption:row['caption']};
    });
    if (!sections.length) throw Error('Empty catalog');
    return {people, sections};
  }
  async save(userId: number, perms: Grant[], original: Grant[]) {
    if (!this.superAdmin() || userId === this.auth.getCurrentUserId() || !perms.length) throw Error('Forbidden');
    const sanitized = parseGrants(perms, userId).filter(g => g.menuId !== 11);
    if (!sanitized.length) throw Error('No editable grants');
    // The reserved section cannot be delegated. Carry its existing flags through a full replacement.
    const latest = await this.permissions(userId);
    if (latest.length !== original.length || latest.some(row => {
      const prior = original.find(g => g.menuId === row.menuId);
      return !prior || actions.some(key => prior[key] !== row[key]);
    })) throw Error('Permissions changed since loading');
    const reserved = latest.find(g => g.menuId === 11);
    if (reserved) sanitized.push(reserved);
    const response = await firstValueFrom(this.http.post(endpoint + '/SetUserPermissionsCompany',
      {userId,perms:sanitized}, {responseType:'text'}).pipe(timeout(20000)));
    if (response && /^(?:[\[{]|false)/.test(response.trim())) {
      const r = JSON.parse(response);
      if (r === false || r?.success === false || r?.isSuccess === false || r?.result === false) throw Error('Rejected');
    }
  }
}

export const permissionGuard: CanActivateFn = async (_, state) => {
  const access = inject(AdminAccess), router = inject(Router), auth = inject(AuthService);
  if (!auth.validateSession() || !auth.isAdmin()) return router.createUrlTree(['/home']);
  await access.ensure();
  return access.route(state.url) || router.createUrlTree(['/admin']);
};

export function requestRule(path: string, method: string): [number, Operation] | null {
  const [resource, action] = path.toLowerCase().split(/[/?]/);
  const menu = resources[resource];
  if (!menu) return null;
  const op = method === 'GET' ? 'read' : method === 'DELETE' ? 'delete' :
    method === 'POST' && !/^(acceptorder|cancelorder|completeorder|completepayment|updatepackagedetail|updatepackage)$/.test(action) ? 'insert' : 'update';
  return [menu,op];
}

// Only scope the client-side check to admin screens. API authorization remains server-side.
export const adminRequestGuard: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(base) || !/^\/admin(?:[/?#]|$)/.test(inject(Router).url)) return next(req);
  const path = req.url.slice(base.length);
  const rule = requestRule(path, req.method);
  if (!rule) return next(req);
  const access = inject(AdminAccess);
  const auth = inject(AuthService);
  if (access.superAdmin()) return next(req);
  if (req.method === 'GET' && path === 'UsersPermissions?UserId=' + auth.getCurrentUserId()) return next(req);
  if ((rule[0] === 10 && req.method !== 'GET' && (req.body as {userTypeId?:number} | null)?.userTypeId !== 3) ||
      !access.can(...rule)) return throwError(() => new HttpErrorResponse({status:403, url:req.url}));
  return next(req);
};
