import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule, JsonPipe, DecimalPipe } from '@angular/common';
import { HttpClient, HttpHeaders, HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { catchError, map, tap, throwError } from 'rxjs';

// IMPORTANTE: Importamos el nuevo componente del dueño
import { OwnerDashboardComponent } from './owner-dashboard/owner-dashboard';

// --- INTERFACES (Modelos) ---

interface AuthResponse {
  token: string;
}

interface Plan {
  id: number;
  name: string;
  price: number;
}

interface BusinessAccount {
  saasAccountId: number;
  accountName: string;
  appBusinessId: number;
  businessName: string;
  phone: string;
  slug: string;
  subscriptionStatus: string;
}

interface CreateForm {
  BusinessName: string;
  Slug: string;
  Phone: string;
  AccountName: string;
  PlanId: number;
  OwnerEmail: string;
  OwnerPassword: string;
}

interface EditForm {
  SaasAccountId: number;
  AppBusinessId: number;
  BusinessName: string;
  Slug: string;
  Phone: string;
  AccountName: string;
  PlanId: number;
}

interface LoginDto {
  Email: string;
  Password: string;
}

@Component({
  selector: 'app-root',
  standalone: true,
  // Agregamos OwnerDashboardComponent a los imports
  imports: [CommonModule, FormsModule, JsonPipe, OwnerDashboardComponent],
  template: `
    <div class="bg-gray-900 min-h-screen text-white p-4 sm:p-10">
      <div class="max-w-6xl mx-auto"> <!-- Ancho máximo aumentado para el dashboard -->
        
        <!-- ======================= -->
        <!-- VISTA DE LOGIN (Común) -->
        <!-- ======================= -->
        @if (!isAuthenticated()) {
          <div class="max-w-md mx-auto bg-gray-800 rounded-lg shadow-xl p-6 sm:p-8 mt-10">
            <h1 class="text-3xl font-bold text-center mb-6 text-indigo-400">
              Acceso a la Plataforma
            </h1>
            <form #loginForm="ngForm" (ngSubmit)="onLogin()">
              <div class="mb-4">
                <label class="block text-sm font-medium text-gray-300 mb-2">Email</label>
                <input type="email" [(ngModel)]="loginModel.Email" name="Email" class="w-full p-3 bg-gray-700 rounded-md border border-gray-600 text-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none" required>
              </div>
              <div class="mb-6">
                <label class="block text-sm font-medium text-gray-300 mb-2">Contraseña</label>
                <input type="password" [(ngModel)]="loginModel.Password" name="Password" class="w-full p-3 bg-gray-700 rounded-md border border-gray-600 text-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none" required>
              </div>
              <button type="submit" class="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 px-4 rounded-md transition" [disabled]="loginForm.invalid">Entrar</button>
              
              @if (errorMessage()) {
                <div class="mt-4 p-3 bg-red-900/50 text-red-200 rounded-md text-center text-sm border border-red-800">{{ errorMessage() }}</div>
              }
            </form>
          </div>
        }

        <!-- ======================= -->
        <!-- AREA AUTENTICADA -->
        <!-- ======================= -->
        @if (isAuthenticated()) {
          
          <!-- BARRA SUPERIOR (Común) -->
          <div class="flex flex-col sm:flex-row justify-between items-center mb-8 pb-4 border-b border-gray-700">
            <div>
              <h1 class="text-3xl font-bold text-indigo-400 mb-1">
                @if (userRole() === 'SuperAdmin') { Panel SuperAdmin }
                @else if (userRole() === 'Owner') { Panel de Negocio }
                @else { Bienvenido }
              </h1>
              <p class="text-sm text-gray-400">Rol: {{ userRole() }}</p>
            </div>
            
            <div class="flex items-center gap-4 mt-4 sm:mt-0">
              <!-- Botón Crear solo visible para SuperAdmin -->
              @if (userRole() === 'SuperAdmin') {
                <button (click)="openModalForCreate()" class="bg-blue-600 hover:bg-blue-500 text-white font-bold py-2 px-4 rounded-md shadow-md transition">
                  + Nuevo Negocio
                </button>
              }
              <button (click)="onLogout()" class="bg-red-600 hover:bg-red-500 text-white font-bold py-2 px-4 rounded-md shadow-md transition">
                Cerrar Sesión
              </button>
            </div>
          </div>

          <!-- MENSAJES GLOBALES -->
          @if (successMessage()) { <div class="mb-6 p-4 bg-green-900/50 border border-green-800 text-green-200 rounded-md text-center shadow-sm">{{ successMessage() }}</div> }
          @if (errorMessage()) { <div class="mb-6 p-4 bg-red-900/50 border border-red-800 text-red-200 rounded-md text-center shadow-sm">{{ errorMessage() }}</div> }


          <!-- ================================ -->
          <!-- OPCIÓN A: VISTA DE SUPER ADMIN -->
          <!-- ================================ -->
          @if (userRole() === 'SuperAdmin') {
            <div class="bg-gray-800 rounded-lg shadow-xl overflow-hidden">
              <div class="overflow-x-auto">
                <table class="min-w-full text-left text-sm">
                  <thead class="bg-gray-900 text-gray-400 uppercase font-semibold">
                    <tr>
                      <th class="p-4">ID</th>
                      <th class="p-4">Negocio</th>
                      <th class="p-4">Cuenta / Slug</th>
                      <th class="p-4">Estado</th>
                      <th class="p-4 text-center">Acciones</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-gray-700">
                    @for (biz of businesses(); track biz.saasAccountId) {
                      <tr class="hover:bg-gray-750 transition">
                        <td class="p-4 font-mono text-gray-500">#{{ biz.saasAccountId }}</td>
                        <td class="p-4">
                          <div class="font-bold text-white">{{ biz.businessName }}</div>
                          <div class="text-xs text-gray-400">{{ biz.phone }}</div>
                        </td>
                        <td class="p-4">
                          <div class="text-white">{{ biz.accountName }}</div>
                          <div class="text-xs text-indigo-400">/{{ biz.slug }}</div>
                        </td>
                        <td class="p-4">
                          <span class="px-2 py-1 rounded-full text-xs font-bold border"
                            [class.bg-green-900]="biz.subscriptionStatus === 'trialing'" 
                            [class.border-green-700]="biz.subscriptionStatus === 'trialing'"
                            [class.text-green-200]="biz.subscriptionStatus === 'trialing'"
                            [class.bg-red-900]="biz.subscriptionStatus !== 'trialing'"
                            [class.border-red-700]="biz.subscriptionStatus !== 'trialing'"
                            [class.text-red-200]="biz.subscriptionStatus !== 'trialing'">
                            {{ biz.subscriptionStatus | uppercase }}
                          </span>
                        </td>
                        <td class="p-4 flex justify-center space-x-3">
                            <button (click)="onEdit(biz)" class="text-blue-400 hover:text-blue-300 font-medium transition">Editar</button>
                            <button (click)="onDelete(biz)" class="text-red-400 hover:text-red-300 font-medium transition">Borrar</button>
                        </td>
                      </tr>
                    } @empty {
                      <tr><td colspan="5" class="p-8 text-center text-gray-500 italic">No hay negocios registrados en el sistema.</td></tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>
          }

          <!-- ================================ -->
          <!-- OPCIÓN B: VISTA DE DUEÑO (OWNER) -->
          <!-- ================================ -->
          @if (userRole() === 'Owner') {
            <!-- Aquí incrustamos el componente hijo que creamos -->
            <app-owner-dashboard></app-owner-dashboard>
          }

        }
      </div>
    </div>

    <!-- MODAL (SuperAdmin) -->
    @if (isModalOpen()) {
      <div class="modal-backdrop" (click)="closeModal()"></div>
      <div class="modal-content bg-gray-800 rounded-lg shadow-2xl p-6 w-full max-w-lg border border-gray-700">
        <h2 class="text-2xl font-bold text-indigo-400 mb-6 border-b border-gray-700 pb-2">
            {{ isEditingMode() ? 'Editar Negocio' : 'Registrar Nuevo Negocio' }}
        </h2>
        
        <form #formRef="ngForm" (ngSubmit)="onSubmitForm()">
          <div class="grid grid-cols-1 gap-4">
            
            <div>
              <label class="block text-xs font-bold text-gray-400 uppercase mb-1">Nombre Público</label>
              <input type="text" [(ngModel)]="formData.businessName" name="businessName" required class="w-full p-2 bg-gray-900 rounded border border-gray-600 text-white focus:border-indigo-500 outline-none">
            </div>
            <div class="grid grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-bold text-gray-400 uppercase mb-1">Slug (URL)</label>
                <input type="text" [(ngModel)]="formData.slug" name="slug" required class="w-full p-2 bg-gray-900 rounded border border-gray-600 text-white focus:border-indigo-500 outline-none">
              </div>
              <div>
                <label class="block text-xs font-bold text-gray-400 uppercase mb-1">Teléfono</label>
                <input type="tel" [(ngModel)]="formData.phone" name="phone" class="w-full p-2 bg-gray-900 rounded border border-gray-600 text-white focus:border-indigo-500 outline-none">
              </div>
            </div>
            <div>
              <label class="block text-xs font-bold text-gray-400 uppercase mb-1">Nombre Cuenta (Interno)</label>
              <input type="text" [(ngModel)]="formData.accountName" name="accountName" required class="w-full p-2 bg-gray-900 rounded border border-gray-600 text-white focus:border-indigo-500 outline-none">
            </div>
            <div>
              <label class="block text-xs font-bold text-gray-400 uppercase mb-1">Plan de Suscripción</label>
              <select [(ngModel)]="formData.planId" name="planId" required class="w-full p-2 bg-gray-900 rounded border border-gray-600 text-white focus:border-indigo-500 outline-none h-10">
                @for (plan of plans(); track plan.id) {
                  <option [ngValue]="plan.id">{{ plan.name }} ({{ plan.price | number:'1.2-2' }} / mes)</option>
                }
              </select>
            </div>

            @if (!isEditingMode()) {
                <div class="pt-4 mt-2 border-t border-gray-700">
                    <p class="text-sm text-indigo-300 mb-3 font-semibold">Credenciales del Dueño</p>
                    <div class="space-y-3">
                      <div>
                        <label class="block text-xs font-bold text-gray-400 uppercase mb-1">Email</label>
                        <input type="email" [(ngModel)]="formData.ownerEmail" name="ownerEmail" required class="w-full p-2 bg-gray-900 rounded border border-gray-600 text-white focus:border-indigo-500 outline-none">
                      </div>
                      <div>
                        <label class="block text-xs font-bold text-gray-400 uppercase mb-1">Contraseña</label>
                        <input type="password" [(ngModel)]="formData.ownerPassword" name="ownerPassword" required class="w-full p-2 bg-gray-900 rounded border border-gray-600 text-white focus:border-indigo-500 outline-none">
                      </div>
                    </div>
                </div>
            }
          </div>
          
          <div class="mt-8 flex justify-end space-x-3 border-t border-gray-700 pt-4">
            <button type="button" (click)="closeModal()" class="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded transition" [disabled]="isLoadingAction()">Cancelar</button>
            <button type="submit" class="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded transition shadow-lg disabled:opacity-50" [disabled]="formRef.invalid || isLoadingAction()">
              {{ isLoadingAction() ? 'Procesando...' : (isEditingMode() ? 'Guardar Cambios' : 'Registrar Negocio') }}
            </button>
          </div>
        </form>
      </div>
    }

    <style>
      .modal-backdrop { position: fixed; top: 0; left: 0; width: 100%; height: 100%; background-color: rgba(0,0,0,0.8); z-index: 1000; backdrop-filter: blur(2px); }
      .modal-content { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); z-index: 1001; max-height: 90vh; overflow-y: auto; }
    </style>
  `
})
export class App implements OnInit {
  private http = inject(HttpClient);
  private apiUrl = 'https://localhost:7191/api';

  isAuthenticated = signal(false);
  token = signal<string | null>(null);
  // Nuevo Signal para guardar el rol
  userRole = signal<string>(''); 

  errorMessage = signal<string | null>(null);
  successMessage = signal<string | null>(null);
  
  loginModel: LoginDto = { Email: '', Password: '' };
  businesses = signal<BusinessAccount[]>([]);
  plans = signal<Plan[]>([]);
  
  isModalOpen = signal(false);
  isEditingMode = signal(false);
  isLoadingAction = signal(false);

  editingSaasAccountId: number = 0;
  editingAppBusinessId: number = 0;

  formData = {
    businessName: '', slug: '', phone: '', accountName: '',
    planId: 0, ownerEmail: '', ownerPassword: ''
  };

  ngOnInit(): void { this.checkAuthStatus(); }

  // --- HELPERS ---

  // Función manual para decodificar JWT (evita instalar librerías extra)
  private getUserRole(token: string): string {
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      // Identity suele usar este claim largo para el Rol
      const roleClaim = "http://schemas.microsoft.com/ws/2008/06/identity/claims/role";
      // Retornamos el rol o 'Unknown'
      return payload[roleClaim] || payload['role'] || 'Unknown';
    } catch (e) {
      return '';
    }
  }

  // --- AUTH ---

  checkAuthStatus(): void {
    const storedToken = localStorage.getItem('jwt_token');
    if (storedToken) {
      this.token.set(storedToken);
      const role = this.getUserRole(storedToken);
      this.userRole.set(role);
      this.isAuthenticated.set(true);

      // Lógica de carga según Rol
      if (role === 'SuperAdmin') {
        this.loadPlans();
        this.loadBusinesses();
      }
      // Si es Owner, el componente <app-owner-dashboard> cargará sus propios datos
    }
  }

  onLogin(): void {
    this.errorMessage.set(null);
    this.http.post<AuthResponse>(`${this.apiUrl}/Account/Login`, this.loginModel)
      .pipe(
        tap(res => {
          localStorage.setItem('jwt_token', res.token);
          this.token.set(res.token);
          
          // Decodificar Rol inmediatamente
          const role = this.getUserRole(res.token);
          this.userRole.set(role);
          
          this.isAuthenticated.set(true);

          if (role === 'SuperAdmin') {
            this.loadPlans();
            this.loadBusinesses();
          }
        }),
        catchError(err => {
          this.errorMessage.set(err.status === 401 ? 'Credenciales incorrectas.' : 'Error de conexión.');
          return throwError(() => err);
        })
      ).subscribe();
  }

  onLogout(): void {
    localStorage.removeItem('jwt_token');
    this.isAuthenticated.set(false);
    this.token.set(null);
    this.userRole.set('');
    this.businesses.set([]);
    this.errorMessage.set(null);
    this.successMessage.set(null);
  }

  getHeaders(): HttpHeaders {
    return new HttpHeaders({
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${this.token()}`
    });
  }

  // --- SUPERADMIN LOGIC ---

  loadBusinesses(): void {
    this.http.get<BusinessAccount[]>(`${this.apiUrl}/SuperAdmin`, { headers: this.getHeaders() })
      .pipe(
        map(data => data || []),
        catchError(err => { 
            console.error(err);
            // Si falla la carga (ej. token expirado), logout
            if (err.status === 401) this.onLogout();
            return throwError(() => err); 
        })
      ).subscribe(data => this.businesses.set(data));
  }

  loadPlans(): void {
    this.http.get<Plan[]>(`${this.apiUrl}/Plans`)
      .subscribe(data => {
        this.plans.set(data);
        if(data.length > 0) this.formData.planId = data[0].id;
      });
  }

  openModalForCreate(): void {
    this.isEditingMode.set(false);
    this.resetForm();
    this.isModalOpen.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.loadPlans();
  }

  onEdit(biz: BusinessAccount): void {
    this.isEditingMode.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.editingSaasAccountId = biz.saasAccountId;
    this.editingAppBusinessId = biz.appBusinessId;

    this.formData = {
      businessName: biz.businessName,
      slug: biz.slug,
      phone: biz.phone,
      accountName: biz.accountName,
      planId: 0, ownerEmail: '', ownerPassword: ''
    };

    if (this.plans().length > 0) this.formData.planId = this.plans()[0].id;
    this.isModalOpen.set(true);
  }

  closeModal(): void {
    this.isModalOpen.set(false);
    this.isLoadingAction.set(false);
  }

  resetForm(): void {
    this.formData = {
      businessName: '', slug: '', phone: '', accountName: '',
      planId: this.plans().length > 0 ? this.plans()[0].id : 0,
      ownerEmail: '', ownerPassword: ''
    };
  }

  onSubmitForm(): void {
    this.isLoadingAction.set(true);
    this.errorMessage.set(null);

    if (this.isEditingMode()) {
        const updateDto: EditForm = {
            SaasAccountId: this.editingSaasAccountId,
            AppBusinessId: this.editingAppBusinessId,
            BusinessName: this.formData.businessName,
            Slug: this.formData.slug,
            Phone: this.formData.phone,
            AccountName: this.formData.accountName,
            PlanId: this.formData.planId
        };
        this.http.put(`${this.apiUrl}/SuperAdmin/${this.editingSaasAccountId}`, updateDto, { headers: this.getHeaders() })
            .subscribe({
                next: () => {
                    this.successMessage.set('Negocio actualizado.');
                    this.closeModal();
                    this.loadBusinesses();
                },
                error: (err) => this.handleError(err)
            });
    } else {
        const createDto: CreateForm = {
            BusinessName: this.formData.businessName,
            Slug: this.formData.slug,
            Phone: this.formData.phone,
            AccountName: this.formData.accountName,
            PlanId: this.formData.planId,
            OwnerEmail: this.formData.ownerEmail,
            OwnerPassword: this.formData.ownerPassword
        };
        this.http.post(`${this.apiUrl}/SuperAdmin`, createDto, { headers: this.getHeaders() })
            .subscribe({
                next: () => {
                    this.successMessage.set('Negocio creado.');
                    this.closeModal();
                    this.loadBusinesses();
                },
                error: (err) => this.handleError(err)
            });
    }
  }

  onDelete(biz: BusinessAccount): void {
    if(!confirm(`¿Borrar "${biz.businessName}"?`)) return;
    this.http.delete(`${this.apiUrl}/SuperAdmin/${biz.saasAccountId}`, { headers: this.getHeaders() })
        .subscribe({
            next: () => {
                this.successMessage.set('Negocio eliminado.');
                this.loadBusinesses();
            },
            error: (err) => this.errorMessage.set('Error al eliminar.')
        });
  }

  handleError(error: any): void {
    console.error(error);
    this.isLoadingAction.set(false);
    if (error.status === 400) this.errorMessage.set('Datos inválidos.');
    else this.errorMessage.set('Error del servidor.');
  }
}