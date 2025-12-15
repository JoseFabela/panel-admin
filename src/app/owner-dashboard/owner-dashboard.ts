import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule, DatePipe, CurrencyPipe } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { FormsModule } from '@angular/forms';

// --- INTERFACES ---
interface Client { 
  id: number; 
  name: string; 
  phone: string; 
  email?: string; 
  totalAppointments?: number; 
  lastVisit?: string; 
    riskAnalysis?: RiskAnalysis;

}
interface RiskAnalysis {
  score: number;        // Porcentaje de riesgo (ej: 100)
  label: string;        // "Alto Riesgo", "Riesgo Medio", "Confiable"
  color: string;        // "red", "yellow", "green", "blue", "gray"
  error?: string;       // Opcional: mensaje de error
}
interface UpdateClientDto {
  name: string;
  phone: string;
  email?: string;
}
interface Service { 
  id: number; 
  name: string; 
  description?: string; 
  durationMinutes: number; 
  price: number; 
}
interface Appointment { 
  id: number; 
  startTime: string; 
  endTime: string; 
  status: string; 
  client?: Client; 
  service?: Service; 
  notes?: string; 
}
interface ClientHistoryItem { 
  id: number; 
  startTime: string; 
  serviceName: string; 
  servicePrice: number; 
  status: string; 
  notes?: string; 
}
interface CreateAppointmentDto {
  ServiceId: number;
  StartTime: string; 
  ClientId?: number;
  NewClientName?: string;
  NewClientPhone?: string;
  NewClientEmail?: string;
  Notes?: string;
}
interface CalendarDay {
  date: Date;
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  appointmentCount: number;
}
interface Availability {
  dayOfWeek: number;
  isClosed: boolean;
  startTime: string;
  endTime: string;
}
interface TimeSlot {
  time: string;
  dateIso: string;
  available: boolean;
}

@Component({
  selector: 'app-owner-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe, CurrencyPipe],
  template: `
    <div class="min-h-screen bg-gray-950 text-white flex">
      
      <!-- SIDEBAR DE NAVEGACIÓN -->
      <aside class="w-64 bg-gray-900 border-r border-gray-800 flex-shrink-0 hidden md:flex flex-col fixed h-full z-20">
        <div class="p-6 border-b border-gray-800">
           <h1 class="text-xl font-bold bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent tracking-tight">
              {{ businessInfo()?.name || 'Admin Panel' }}
           </h1>
           <p class="text-xs text-gray-500 mt-1">Gestión de Negocio</p>
        </div>
        
        <nav class="flex-1 p-4 space-y-2">
            <button (click)="currentTab.set('dashboard')" 
                    class="w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200"
                    [class.bg-indigo-600]="currentTab() === 'dashboard'"
                    [class.text-white]="currentTab() === 'dashboard'"
                    [class.text-gray-400]="currentTab() !== 'dashboard'"
                    [class.hover:bg-gray-800]="currentTab() !== 'dashboard'">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"/></svg>
                Dashboard
            </button>

            <button (click)="currentTab.set('clients')" 
                    class="w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200"
                    [class.bg-indigo-600]="currentTab() === 'clients'"
                    [class.text-white]="currentTab() === 'clients'"
                    [class.text-gray-400]="currentTab() !== 'clients'"
                    [class.hover:bg-gray-800]="currentTab() !== 'clients'">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"/></svg>
                Clientes
            </button>
        </nav>

        <div class="p-4 border-t border-gray-800">
             <button (click)="openAvailabilityModal()" class="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-gray-400 hover:bg-gray-800 transition-all">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                Horario
            </button>
        </div>
      </aside>

      <!-- CONTENIDO PRINCIPAL (CON MARGEN PARA SIDEBAR) -->
      <main class="md:ml-64 flex-1 p-6 min-h-screen relative">
        
        <!-- VIEW: DASHBOARD -->
        @if (currentTab() === 'dashboard') {
            <header class="flex justify-between items-center mb-8 animate-fadeIn">
                <div>
                    <h2 class="text-2xl font-bold text-white">Panel de Control</h2>
                    <p class="text-gray-400 text-sm">Resumen de tu actividad</p>
                </div>
                <button (click)="openAvailabilityModal()" 
            class="bg-purple-600 hover:bg-purple-500 text-white font-bold py-2.5 px-5 rounded-xl shadow-lg flex items-center gap-2 transition-transform transform hover:scale-105">
      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>
      </svg>
      Configurar Horario
    </button>
                <button (click)="openAppointmentModal()" class="bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2.5 px-5 rounded-xl shadow-lg flex items-center gap-2 transition-transform transform hover:scale-105">
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/></svg>
                    Nueva Cita
                </button>
            </header>

            <!-- SECCIÓN DE SOLICITUDES PENDIENTES -->
            @if (pendingAppointments().length > 0) {
              <div class="mb-8 bg-yellow-900/20 border border-yellow-700/50 rounded-2xl p-6 animate-fadeIn">
                <h3 class="text-lg font-bold text-yellow-400 mb-4 flex items-center gap-2">
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/></svg>
                  Solicitudes Pendientes ({{ pendingAppointments().length }})
                </h3>
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  @for (app of pendingAppointments(); track app.id) {
                    <div class="bg-gray-800 p-4 rounded-xl border border-gray-700 shadow-lg">
                      <div class="flex justify-between items-start mb-2">
                        <div class="font-bold text-white">{{ app.client?.name }}</div>
                        <div class="text-xs bg-yellow-500/20 text-yellow-300 px-2 py-1 rounded">Pendiente</div>
                      </div>
                      <div class="text-sm text-gray-400 mb-1">{{ app.service?.name }}</div>
                      <div class="text-sm text-indigo-300 font-mono mb-3">{{ utcDate(app.startTime) | date:'EEEE d, h:mm a' }}</div>
                      
                      @if (app.notes) {
                        <div class="text-xs text-gray-500 italic mb-3 bg-gray-900 p-2 rounded border border-gray-700">"{{ app.notes }}"</div>
                      }

                      <div class="flex gap-2 mt-auto">
                        <button (click)="confirmAppointment(app)" class="flex-1 bg-green-600 hover:bg-green-500 text-white text-xs font-bold py-2 rounded transition">
                          Confirmar
                        </button>
                        <button (click)="rejectWithWhatsApp(app)" class="flex-1 bg-gray-700 hover:bg-green-700 text-white text-xs font-bold py-2 rounded transition flex items-center justify-center gap-1 border border-gray-600">
                          <svg class="w-3 h-3" fill="currentColor" viewBox="0 0 24 24"><path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z"/></svg>
                          WhatsApp
                        </button>
                      </div>
                    </div>
                  }
                </div>
              </div>
            }

            <!-- STATS & GRID -->
            <div class="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8 animate-fadeIn">
                <div class="bg-gradient-to-br from-blue-900/30 to-blue-800/20 border border-blue-700/30 rounded-2xl p-6">
                    <p class="text-blue-300 text-sm font-medium">Servicios</p>
                    <p class="text-3xl font-bold mt-2 text-white">{{ services().length }}</p>
                </div>
                <div class="bg-gradient-to-br from-green-900/30 to-green-800/20 border border-green-700/30 rounded-2xl p-6">
                    <p class="text-green-300 text-sm font-medium">Citas Hoy</p>
                    <p class="text-3xl font-bold mt-2 text-white">{{ getTodaysAppointments().length }}</p>
                </div>
                <div class="bg-gradient-to-br from-purple-900/30 to-purple-800/20 border border-purple-700/30 rounded-2xl p-6">
                    <p class="text-purple-300 text-sm font-medium">Ingresos Mens.</p>
                    <p class="text-3xl font-bold mt-2 text-white">{{ getMonthlyRevenue() | currency }}</p>
                </div>
            </div>

            <div class="grid grid-cols-1 xl:grid-cols-3 gap-8 animate-fadeIn">
                <!-- COLUMNA SERVICIOS -->
                <div class="xl:col-span-1 space-y-6">
                    <div class="bg-gray-800/50 border border-gray-700 rounded-2xl p-6">
                        <h3 class="text-lg font-bold mb-4 text-white">Servicios</h3>
                        <div class="space-y-3 max-h-60 overflow-y-auto custom-scrollbar pr-2">
                            @for (service of services(); track service.id) {
                                <div (click)="startEditingService(service)" class="flex justify-between items-center bg-gray-900/50 p-3 rounded-xl border border-gray-700 hover:border-indigo-500 cursor-pointer transition">
                                    <div>
                                        <div class="font-bold text-sm">{{ service.name }}</div>
                                        <div class="text-xs text-gray-400">{{ service.durationMinutes }} min • <span class="text-green-400">{{ service.price | currency }}</span></div>
                                    </div>
                                    <button (click)="deleteService(service); $event.stopPropagation()" class="text-gray-600 hover:text-red-500"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg></button>
                                </div>
                            }
                        </div>
                        <!-- Formulario Servicio -->
                        <form (ngSubmit)="saveService()" class="mt-4 space-y-3 pt-4 border-t border-gray-700">
                             <input type="text" [(ngModel)]="serviceForm.name" name="name" placeholder="Nuevo Servicio" class="w-full p-2 bg-gray-900 rounded border border-gray-600 text-sm focus:border-indigo-500 outline-none">
                             <div class="flex gap-2">
                                <input type="number" [(ngModel)]="serviceForm.durationMinutes" name="dur" placeholder="Min" class="w-1/2 p-2 bg-gray-900 rounded border border-gray-600 text-sm focus:border-indigo-500 outline-none">
                                <input type="number" [(ngModel)]="serviceForm.price" name="price" placeholder="$" class="w-1/2 p-2 bg-gray-900 rounded border border-gray-600 text-sm focus:border-indigo-500 outline-none">
                             </div>
                             <button type="submit" class="w-full bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold py-2 rounded transition">{{ isEditingService() ? 'Actualizar' : 'Agregar' }}</button>
                             @if(isEditingService()) { <button type="button" (click)="cancelEditService()" class="w-full text-xs text-gray-400 hover:text-white">Cancelar</button> }
                        </form>
                    </div>
                </div>

                <!-- COLUMNA CALENDARIO -->
                <div class="xl:col-span-2 space-y-6">
                    <div class="bg-gray-800/50 border border-gray-700 rounded-2xl p-6">
                        <div class="flex justify-between items-center mb-4">
                            <h3 class="text-lg font-bold text-white">{{ viewDate() | date:'MMMM yyyy' }}</h3>
                            <div class="flex gap-2">
                                <button (click)="changeMonth(-1)" class="p-1 hover:bg-gray-700 rounded"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/></svg></button>
                                <button (click)="goToToday()" class="text-xs bg-gray-700 px-2 py-1 rounded hover:bg-gray-600">Hoy</button>
                                <button (click)="changeMonth(1)" class="p-1 hover:bg-gray-700 rounded"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/></svg></button>
                            </div>
                        </div>
                        
                        <!-- Grid Calendario Simplificado Visualmente -->
                        <div class="grid grid-cols-7 gap-1">
                            @for (day of calendarDays(); track $index) {
                                <div (click)="selectDate(day.date)" class="h-16 border border-gray-700 rounded-lg p-1 cursor-pointer relative transition"
                                     [class.bg-indigo-900_50]="day.isSelected"
                                     [class.opacity-30]="!day.isCurrentMonth">
                                    <span class="text-xs" [class.text-emerald-400]="day.isToday">{{ day.dayNumber }}</span>
                                    @if(day.appointmentCount > 0) {
                                        <div class="absolute bottom-1 right-1 bg-indigo-600 text-[10px] w-5 h-5 flex items-center justify-center rounded-full">{{ day.appointmentCount }}</div>
                                    }
                                </div>
                            }
                        </div>
                    </div>

                    <!-- Citas del Día -->
                    <div class="bg-gray-800 rounded-2xl border border-gray-700 p-6">
                        <h3 class="text-white font-bold mb-3">{{ selectedDate() | date:'EEEE d MMMM' }}</h3>
                        <div class="space-y-2">
                            @for (app of selectedDayAppointments(); track app.id) {
                                <div (click)="editAppointment(app)" class="flex justify-between items-center bg-gray-900 p-3 rounded-xl border border-gray-700 cursor-pointer hover:border-indigo-500">
                                    <div class="flex items-center gap-3">
                                        <div class="text-center">
                                            <div class="font-bold text-white">{{ utcDate(app.startTime) | date:'HH:mm' }}</div>
                                            <div class="text-[10px] text-gray-500">{{ utcDate(app.endTime) | date:'HH:mm' }}</div>
                                        </div>
                                        <div>
                                            <div class="font-bold text-gray-300">{{ app.client?.name }}</div>
                                            <div class="text-xs text-gray-500">{{ app.service?.name }}</div>
                                        </div>
                                    </div>
                                    <div class="flex items-center gap-2">
                                        <span class="text-xs px-2 py-1 rounded bg-gray-800 border border-gray-600 text-gray-300">{{ getStatusText(app.status) }}</span>
                                        <!-- Botón CANCELAR -->
                                        @if (app.status !== 'cancelled') {
                                            <button (click)="cancelAppointment(app, $event)" title="Cancelar Cita" class="text-gray-500 hover:text-yellow-500 p-1 hover:bg-gray-800 rounded-lg transition-colors">
                                                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"/></svg>
                                            </button>
                                        }
                                        <!-- Botón BORRAR -->
                                        <button (click)="deleteAppointment(app, $event)" class="text-gray-500 hover:text-red-500"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg></button>
                                    </div>
                                </div>
                            } @empty { <p class="text-gray-500 text-sm italic">No hay citas este día.</p> }
                        </div>
                    </div>
                </div>
            </div>
        }

        <!-- VIEW: CLIENTES (CRM) -->
        @if (currentTab() === 'clients') {
            <div class="animate-fadeIn">
                <header class="flex justify-between items-center mb-8">
    <div>
        <h2 class="text-2xl font-bold text-white">Mis Clientes</h2>
        <p class="text-gray-400 text-sm">Base de datos de tus clientes</p>
        <p class="text-gray-500 text-xs mt-1">
  Mostrando {{ displayStartIndex() }} a {{ displayEndIndex() }} de {{ totalClientsFromBackend() }} clientes
  @if (clientSearch()) {
    <span class="text-indigo-400">- Buscando: "{{ clientSearch() }}"</span>
  }
  (Página {{ currentPage() }} de {{ totalPages() }})
</p>
    </div>
                    <div class="flex items-center gap-4">
                      <!-- Buscador -->
                      <div class="relative">
                          <div class="relative">
                              <!-- Reemplaza el input de búsqueda actual con este: -->
<input 
    type="text" 
    [ngModel]="clientSearch()"
    (ngModelChange)="onSearchChange($event)"
    placeholder="Buscar por nombre, teléfono o email..." 
    class="bg-gray-800 border border-gray-700 text-white pl-10 pr-4 py-2.5 rounded-xl focus:border-indigo-500 outline-none w-64 transition-all"> <svg class="w-5 h-5 text-gray-500 absolute left-3 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
                              </svg>
                              @if (clientSearch()) {
                                  <button 
                                      (click)="clearSearch()"
                                      class="absolute right-3 top-2.5 text-gray-400 hover:text-white">
                                      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
                                      </svg>
                                  </button>
                              }
                          </div>
                      </div>
                      
 <!-- Botón Nuevo Cliente -->
  <button (click)="openNewClientModal()" 
          class="bg-blue-600 hover:bg-blue-500 text-white font-bold py-2.5 px-5 rounded-xl shadow-lg flex items-center gap-2 transition-transform transform hover:scale-105">
    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"/>
    </svg>
    Nuevo Cliente
  </button>
  
                      
                      <button (click)="openAppointmentModal()" class="bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2.5 px-5 rounded-xl shadow-lg flex items-center gap-2 transition-transform transform hover:scale-105">
                          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/></svg>
                          Nueva Cita
                      </button>
                    </div>
                </header>

                <!-- TABLA DE CLIENTES -->
               <!-- TABLA DE CLIENTES -->
@if (clientsLoading()) {
    <div class="text-center py-12">
        <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500 mx-auto"></div>
        <p class="text-gray-400 mt-2">Cargando clientes...</p>
    </div>
} @else if (clients().length === 0) {
    <div class="text-center py-12 bg-gray-800/50 border border-gray-700 rounded-2xl">
        <svg class="w-12 h-12 text-gray-600 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"/>
        </svg>
        <h3 class="text-lg font-semibold text-gray-300">No hay clientes registrados</h3>
        <p class="text-gray-500 mt-1">Los clientes aparecerán aquí cuando crees citas</p>
        <button (click)="openAppointmentModal()" class="mt-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-2 px-4 rounded-lg transition">
            Crear primera cita
        </button>
    </div>
} @else {
    <div class="client-table-container bg-gray-800/50 border border-gray-700 rounded-2xl overflow-hidden shadow-2xl">
        <table class="client-table w-full text-left">
            <thead class="bg-gray-900/80 text-gray-400 uppercase font-semibold">
                <tr>
                    <th class="p-4">CLIENTE</th>
                    <th class="p-4">CONTACTO</th>
                    <th class="p-4">TOTAL CITAS</th>
                   <!-- <th class="p-4">NIVEL DE RIESGO</th> -->
                    <th class="p-4">ÚLTIMA VISITA</th>
                    <th class="p-4 text-right">ACCIONES</th>
                </tr>
            </thead>
            <tbody>
@for (client of paginatedClients(); track client.id) {
                    <tr class="hover:bg-gray-800/30 transition-colors duration-150">
                        <!-- COLUMNA CLIENTE -->
                        <td class="p-4">
                            <div class="flex items-center gap-3">
                                <div class="w-10 h-10 bg-gradient-to-br from-purple-500 to-pink-600 rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                                    {{ getInitials(client.name) }}
                                </div>
                                <div class="min-w-0">
                                    <div class="font-bold text-white text-sm truncate">{{ client.name }}</div>
                                    <div class="text-xs text-gray-400 truncate">ID: {{ client.id }}</div>
                                </div>
                            </div>
                        </td>
                        
                        <!-- COLUMNA CONTACTO -->
                        <td class="p-4 contact-cell">
                            <div class="flex flex-col min-w-0">
                                <span class="contact-phone font-medium text-sm text-white">
                                    {{ client.phone }}
                                </span>
                                @if (client.email) {
                                    <span class="contact-email email-tooltip" [attr.data-email]="client.email" title="{{ client.email }}">
                                        {{ client.email }}
                                    </span>
                                } @else {
                                    <span class="text-xs text-gray-500 italic">Sin email</span>
                                }
                            </div>
                        </td>
                        
                        <!-- COLUMNA TOTAL CITAS -->
                        <td class="p-4">
                            <div class="flex flex-col gap-1">
                                <span class="appointment-badge text-white">
                                    <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/>
                                    </svg>
                                    {{ client.totalAppointments || 0 }}
                                </span>
                                @if ((client.totalAppointments || 0) > 5) {
                                    <span class="text-xs text-green-400 font-medium">⭐ Frecuente</span>
                                } @else if ((client.totalAppointments || 0) === 0) {
                                    <span class="text-xs text-gray-500 italic">Sin citas</span>
                                }
                            </div>
                        </td>
                        
                        <!-- COLUMNA NIVEL DE RIESGO -->
<!--<td class="p-4">
    @if (client.riskAnalysis) {
        <div class="flex flex-col items-start gap-1">
            <span class="text-xs font-bold px-2 py-1 rounded-full border"
                  [class.bg-red-500/20]="client.riskAnalysis.color === 'red'"
                  [class.text-red-400]="client.riskAnalysis.color === 'red'"
                  [class.border-red-500/30]="client.riskAnalysis.color === 'red'"
                  [class.bg-yellow-500/20]="client.riskAnalysis.color === 'yellow'"
                  [class.text-yellow-400]="client.riskAnalysis.color === 'yellow'"
                  [class.border-yellow-500/30]="client.riskAnalysis.color === 'yellow'"
                  [class.bg-green-500/20]="client.riskAnalysis.color === 'green'"
                  [class.text-green-400]="client.riskAnalysis.color === 'green'"
                  [class.border-green-500/30]="client.riskAnalysis.color === 'green'"
                  [class.bg-blue-500/20]="client.riskAnalysis.color === 'blue'"
                  [class.text-blue-400]="client.riskAnalysis.color === 'blue'"
                  [class.border-blue-500/30]="client.riskAnalysis.color === 'blue'"
                  [class.bg-gray-500/20]="client.riskAnalysis.color === 'gray'"
                  [class.text-gray-400]="client.riskAnalysis.color === 'gray'"
                  [class.border-gray-500/30]="client.riskAnalysis.color === 'gray'">
                {{ client.riskAnalysis.label }}
                @if (client.riskAnalysis.score >= 0) {
                    ({{ client.riskAnalysis.score }}%)
                }
            </span>
            @if (client.riskAnalysis.error) {
                <span class="text-xs text-gray-500 italic truncate" title="{{ client.riskAnalysis.error }}">
                    ⚠️ {{ client.riskAnalysis.error }}
                </span>
            }
        </div>
    } @else {
        <span class="text-xs text-gray-500 italic">Sin análisis</span>
    }
</td> -->
                        
                        <!-- COLUMNA ÚLTIMA VISITA -->
                        <td class="p-4">
                            @if (client.lastVisit) {
                                <div class="flex flex-col">
                                    <span class="text-sm text-white font-medium">
                                        {{ utcDate(client.lastVisit) | date:'mediumDate' }}
                                    </span>
                                    <span class="text-xs text-gray-400">
                                        {{ utcDate(client.lastVisit) | date:'shortTime' }}
                                    </span>
                                </div>
                            } @else {
                                <div class="flex flex-col items-start">
                                    <span class="text-sm text-gray-500 italic">Nunca</span>
                                    <span class="text-xs text-gray-600">Sin visitas</span>
                                </div>
                            }
                        </td>
                        
                        <!-- COLUMNA ACCIONES -->
                        <td class="p-4">
                            <div class="action-buttons">
                                <button (click)="openEditClientModal(client)" 
                                        class="action-btn bg-blue-900/30 text-blue-400 hover:bg-blue-800/50 hover:text-blue-300 border border-blue-800/50">
                                    Editar
                                </button>
                                <button (click)="openDeleteClientModal(client)" 
                                        class="action-btn bg-red-900/30 text-red-400 hover:bg-red-800/50 hover:text-red-300 border border-red-800/50">
                                    Eliminar
                                </button>
                                <button (click)="openClientHistory(client)" 
                                        class="action-btn bg-purple-900/30 text-purple-400 hover:bg-purple-800/50 hover:text-purple-300 border border-purple-800/50">
                                    Historial
                                </button>
                                <button (click)="createAppointmentForClient(client)"
                                        class="action-btn bg-emerald-900/30 text-emerald-400 hover:bg-emerald-800/50 hover:text-emerald-300 border border-emerald-800/50">
                                    + Cita
                                </button>
                            </div>
                        </td>
                    </tr>
                } @empty {
                    <tr>
                        <td colspan="6" class="p-8 text-center">
                            <div class="py-8">
                                <svg class="w-12 h-12 text-gray-600 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
                                </svg>
                                <h3 class="text-lg font-semibold text-gray-300">No se encontraron clientes</h3>
                                <p class="text-gray-500 mt-1">No hay clientes que coincidan con "{{ clientSearch() }}"</p>
                                <button (click)="clearSearch()"
                                        class="mt-4 text-indigo-400 hover:text-indigo-300 text-sm font-medium">
                                    Limpiar búsqueda
                                </button>
                            </div>
                        </td>
                    </tr>
                }
            </tbody>
        </table>
    </div>
    <!-- PAGINACIÓN -->
@if (totalPages() > 1) {
  <div class="flex justify-between items-center mt-6 px-4 py-3 bg-gray-800/50 border border-gray-700 rounded-2xl">
    <!-- Información de página -->
    <div class="text-sm text-gray-400">
 Mostrando <span class="font-bold text-white">{{ displayStartIndex() }}</span> 
a <span class="font-bold text-white">{{ displayEndIndex() }}</span> 
      de <span class="font-bold text-white">{{ totalClientsFromBackend() }}</span> clientes
    </div>
    
    <!-- Controles de paginación -->
    <div class="flex items-center gap-2">
      <!-- Botón anterior -->
      <button (click)="changePage(currentPage() - 1)"
              [disabled]="currentPage() === 1"
              class="p-2 rounded-lg border border-gray-700 text-gray-400 hover:text-white hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/>
        </svg>
      </button>
      
      <!-- Números de página -->
<div class="flex gap-1">
  @for (page of getPageNumbers(); track page) {
    @if (page === '...') {
      <span class="px-3 py-1 text-gray-500">...</span>
    } @else {
      <button (click)="goToPage(page)"
              class="min-w-10 h-10 flex items-center justify-center rounded-lg border font-medium transition-all"
              [class.bg-indigo-600]="currentPage() === page"
              [class.border-indigo-500]="currentPage() === page"
              [class.text-white]="currentPage() === page"
              [class.border-gray-700]="currentPage() !== page"
              [class.text-gray-400]="currentPage() !== page"
              [class.hover:bg-gray-800]="currentPage() !== page">
        {{ page }}
      </button>
    }
  }
</div>
      
      <!-- Botón siguiente -->
      <button (click)="changePage(currentPage() + 1)"
              [disabled]="currentPage() === totalPages()"
              class="p-2 rounded-lg border border-gray-700 text-gray-400 hover:text-white hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/>
        </svg>
      </button>
    </div>
    
    <!-- Selector de items por página -->
    <div class="flex items-center gap-2">
      <span class="text-sm text-gray-400">Mostrar:</span>
      <select [(ngModel)]="itemsPerPage"
              (ngModelChange)="onItemsPerPageChange($event)"
              class="bg-gray-800 border border-gray-700 text-white text-sm rounded-lg px-3 py-1.5 focus:border-indigo-500 outline-none">
        <option [ngValue]="5">5</option>
        <option [ngValue]="10">10</option>
        <option [ngValue]="25">25</option>
        <option [ngValue]="50">50</option>
      </select>
      <span class="text-sm text-gray-400">por página</span>
    </div>
  </div>
}
}
            </div>
        }

      </main>
<!-- MODAL NUEVO CLIENTE -->
@if (isNewClientModalOpen()) {
  <div class="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-fadeIn">
    <div class="bg-gray-900 rounded-3xl shadow-2xl w-full max-w-md border border-gray-700 flex flex-col max-h-[90vh]">
      <div class="p-6 border-b border-gray-800 flex justify-between items-center sticky top-0 z-10 bg-gray-900 rounded-t-3xl">
        <h2 class="text-xl font-bold text-white">Nuevo Cliente</h2>
        <button (click)="closeNewClientModal()" class="text-gray-400 hover:text-white">
          <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
          </svg>
        </button>
      </div>
      
      <div class="p-6 space-y-4 overflow-y-auto custom-scrollbar">
        <!-- Nombre -->
        <div>
          <label class="block text-sm font-medium text-gray-300 mb-1">Nombre *</label>
          <input type="text" [(ngModel)]="clientEditForm.name" 
                 class="w-full p-3 bg-gray-800 border border-gray-700 rounded-xl text-white focus:border-indigo-500 outline-none"
                 placeholder="Ej: Juan Pérez">
        </div>
        
        <!-- Teléfono -->
        <div>
          <label class="block text-sm font-medium text-gray-300 mb-1">Teléfono *</label>
          <input type="tel" [(ngModel)]="clientEditForm.phone" 
                 class="w-full p-3 bg-gray-800 border border-gray-700 rounded-xl text-white focus:border-indigo-500 outline-none"
                 placeholder="Ej: 5551234567">
        </div>
        
        <!-- Email -->
        <div>
          <label class="block text-sm font-medium text-gray-300 mb-1">Email</label>
          <input type="email" [(ngModel)]="clientEditForm.email" 
                 class="w-full p-3 bg-gray-800 border border-gray-700 rounded-xl text-white focus:border-indigo-500 outline-none"
                 placeholder="Ej: cliente@email.com">
        </div>
        
        <!-- Información -->
        <div class="mt-4 pt-4 border-t border-gray-800">
          <p class="text-xs text-gray-400">
            El cliente aparecerá en la lista y podrás agendar citas para él inmediatamente.
          </p>
          <p class="text-xs text-gray-400 mt-1">
            El nivel de riesgo se calculará automáticamente cuando tenga citas.
          </p>
        </div>
      </div>
      
      <div class="p-6 border-t border-gray-800 flex justify-end gap-3 bg-gray-900 rounded-b-3xl">
        <button (click)="closeNewClientModal()" 
                class="px-6 py-3 rounded-xl text-gray-400 hover:text-white hover:bg-gray-800 font-medium text-sm">
          Cancelar
        </button>
        <button (click)="createNewClient()" 
                [disabled]="!clientEditForm.name || !clientEditForm.phone"
                class="px-8 py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-xl shadow-lg transition text-sm">
          Crear Cliente
        </button>
      </div>
    </div>
  </div>
}
      <!-- MODAL HISTORIAL CLIENTE -->
      @if (selectedClientForHistory()) {
        <div class="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn">
            <div class="bg-gray-900 rounded-2xl border border-gray-700 w-full max-w-2xl flex flex-col max-h-[85vh]">
                <div class="p-6 border-b border-gray-800 flex justify-between items-center bg-gray-900 rounded-t-2xl">
                    <div>
                        <h3 class="text-xl font-bold text-white">{{ selectedClientForHistory()?.name }}</h3>
                        <p class="text-gray-400 text-sm">Historial de Servicios</p>
                        <div class="flex items-center gap-2 mt-1">
                            <span class="text-xs bg-gray-700 px-2 py-0.5 rounded">{{ selectedClientForHistory()?.phone }}</span>
                            @if (selectedClientForHistory()?.email) {
                                <span class="text-xs bg-gray-700 px-2 py-0.5 rounded">{{ selectedClientForHistory()?.email }}</span>
                            }
                            <span class="text-xs bg-indigo-700 px-2 py-0.5 rounded">
                                {{ selectedClientForHistory()?.totalAppointments || 0 }} citas
                            </span>
                        </div>
                    </div>
                    <button (click)="selectedClientForHistory.set(null)" class="text-gray-400 hover:text-white p-1">
                        <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
                        </svg>
                    </button>
                </div>
                <div class="p-6 overflow-y-auto custom-scrollbar">
                    @if (clientHistoryLoading()) {
                        <div class="text-center py-10">
                            <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500 mx-auto"></div>
                            <p class="text-gray-400 mt-2">Cargando historial...</p>
                        </div>
                    } @else {
                        <div class="space-y-4">
                            @if (clientHistory().length === 0) {
                                <div class="text-center py-8">
                                    <svg class="w-12 h-12 text-gray-600 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
                                    </svg>
                                    <p class="text-gray-500">Este cliente no tiene historial registrado.</p>
                                </div>
                            } @else {
                                <div class="relative border-l-2 border-gray-800 ml-3 pl-6">
                                    @for (item of clientHistory(); track item.id) {
                                        <div class="relative mb-6 last:mb-0">
                                            <div class="absolute -left-[31px] top-1 w-4 h-4 rounded-full bg-gray-900 border-2" 
                                                 [class.border-indigo-500]="item.status === 'confirmed'"
                                                 [class.border-yellow-500]="item.status === 'pending'"
                                                 [class.border-red-500]="item.status === 'cancelled'"
                                                 [class.border-green-500]="item.status === 'completed'">
                                            </div>
                                            <div class="bg-gray-800 p-4 rounded-xl border border-gray-700 hover:border-gray-600 transition">
                                                <div class="flex justify-between items-start mb-2">
                                                    <div>
                                                        <div class="font-bold text-white text-sm">{{ item.serviceName }}</div>
                                                        <div class="text-xs text-gray-500">{{ utcDate(item.startTime) | date:'fullDate' }}</div>
                                                    </div>
                                                    <div class="flex items-center gap-2">
                                                        <span class="text-green-400 text-sm font-mono">{{ item.servicePrice | currency }}</span>
                                                        <span class="px-2 py-0.5 rounded text-xs font-bold uppercase" 
                                                              [class.bg-green-500/20]="item.status === 'confirmed'"
                                                              [class.text-green-400]="item.status === 'confirmed'"
                                                              [class.bg-yellow-500/20]="item.status === 'pending'"
                                                              [class.text-yellow-400]="item.status === 'pending'"
                                                              [class.bg-red-500/20]="item.status === 'cancelled'"
                                                              [class.text-red-400]="item.status === 'cancelled'">
                                                            {{ getStatusText(item.status) }}
                                                        </span>
                                                    </div>
                                                </div>
                                                <div class="text-xs text-gray-400 mb-2">
                                                    {{ utcDate(item.startTime) | date:'shortTime' }}
                                                </div>
                                                @if(item.notes) { 
                                                    <p class="text-sm text-gray-400 italic bg-gray-900/50 p-2 rounded border border-gray-700 mt-2">
                                                        "{{ item.notes }}"
                                                    </p> 
                                                }
                                            </div>
                                        </div>
                                    }
                                </div>
                            }
                        </div>
                    }
                </div>
                <div class="p-4 border-t border-gray-800 flex justify-between items-center bg-gray-900 rounded-b-2xl">
                    <button (click)="selectedClientForHistory.set(null)" 
                            class="px-4 py-2 text-gray-400 hover:text-white text-sm font-medium rounded-lg transition">
                        Cerrar
                    </button>
                    <button (click)="createAppointmentForClient(selectedClientForHistory()!)" 
                            class="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium rounded-lg transition flex items-center gap-2">
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/>
                        </svg>
                        Nueva Cita para este cliente
                    </button>
                </div>
            </div>
        </div>
      }

<!-- MODAL EDITAR CLIENTE -->
@if (isClientEditModalOpen()) {
  <div class="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-fadeIn">
    <div class="bg-gray-900 rounded-3xl shadow-2xl w-full max-w-md border border-gray-700 flex flex-col max-h-[90vh]">
      <div class="p-6 border-b border-gray-800 flex justify-between items-center sticky top-0 z-10 bg-gray-900 rounded-t-3xl">
        <h2 class="text-xl font-bold text-white">Editar Cliente</h2>
        <button (click)="closeClientEditModal()" class="text-gray-400 hover:text-white">
          <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
          </svg>
        </button>
      </div>
      
      <div class="p-6 space-y-4 overflow-y-auto custom-scrollbar">
        <!-- Información del cliente -->
        <div class="mb-4 pb-4 border-b border-gray-800">
          <p class="text-sm text-gray-400">ID: {{ selectedClientForEdit()?.id }}</p>
          <p class="text-sm text-gray-400">
            Citas totales: {{ selectedClientForEdit()?.totalAppointments || 0 }}
          </p>
          @if (selectedClientForEdit()?.riskAnalysis) {
            <div class="mt-2 inline-block">
              <span class="text-xs font-bold px-2 py-1 rounded-full border"
                    [class.bg-red-500/20]="selectedClientForEdit()?.riskAnalysis?.color === 'red'"
                    [class.text-red-400]="selectedClientForEdit()?.riskAnalysis?.color === 'red'">
                {{ selectedClientForEdit()?.riskAnalysis?.label }} 
                ({{ selectedClientForEdit()?.riskAnalysis?.score }}%)
              </span>
            </div>
          }
        </div>
        
        <!-- Nombre -->
        <div>
          <label class="block text-sm font-medium text-gray-300 mb-1">Nombre *</label>
          <input type="text" [(ngModel)]="clientEditForm.name" 
                 class="w-full p-3 bg-gray-800 border border-gray-700 rounded-xl text-white focus:border-indigo-500 outline-none">
        </div>
        
        <!-- Teléfono -->
        <div>
          <label class="block text-sm font-medium text-gray-300 mb-1">Teléfono *</label>
          <input type="tel" [(ngModel)]="clientEditForm.phone" 
                 class="w-full p-3 bg-gray-800 border border-gray-700 rounded-xl text-white focus:border-indigo-500 outline-none">
        </div>
        
        <!-- Email -->
        <div>
          <label class="block text-sm font-medium text-gray-300 mb-1">Email</label>
          <input type="email" [(ngModel)]="clientEditForm.email" 
                 class="w-full p-3 bg-gray-800 border border-gray-700 rounded-xl text-white focus:border-indigo-500 outline-none">
        </div>
        
        <!-- Información adicional (solo lectura) -->
        @if (selectedClientForEdit()?.lastVisit) {
          <div class="mt-4 pt-4 border-t border-gray-800">
            <p class="text-xs text-gray-400">
              <span class="font-medium">Última visita:</span> 
              {{ utcDate(selectedClientForEdit()!.lastVisit!) | date:'medium' }}
            </p>
          </div>
        }
      </div>
      
      <div class="p-6 border-t border-gray-800 flex justify-end gap-3 bg-gray-900 rounded-b-3xl">
        <button (click)="closeClientEditModal()" 
                class="px-6 py-3 rounded-xl text-gray-400 hover:text-white hover:bg-gray-800 font-medium text-sm">
          Cancelar
        </button>
        <button (click)="saveClient()" 
                [disabled]="!clientEditForm.name || !clientEditForm.phone"
                class="px-8 py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-xl shadow-lg transition text-sm">
          Guardar Cambios
        </button>
      </div>
    </div>
  </div>
}

<!-- MODAL ELIMINAR CLIENTE -->
@if (isClientDeleteModalOpen()) {
  <div class="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-fadeIn">
    <div class="bg-gray-900 rounded-3xl shadow-2xl w-full max-w-md border border-gray-700 flex flex-col">
      <div class="p-6 border-b border-gray-800 flex justify-between items-center bg-gray-900 rounded-t-3xl">
        <h2 class="text-xl font-bold text-white">Eliminar Cliente</h2>
        <button (click)="closeClientDeleteModal()" class="text-gray-400 hover:text-white">
          <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
          </svg>
        </button>
      </div>
      
      <div class="p-6">
        <!-- Información del cliente -->
        <div class="flex items-center gap-3 mb-4">
          <div class="w-12 h-12 bg-gradient-to-br from-red-500 to-pink-600 rounded-full flex items-center justify-center text-white font-bold">
            {{ getInitials(selectedClientForDelete()?.name || '') }}
          </div>
          <div>
            <div class="font-bold text-white text-lg">{{ selectedClientForDelete()?.name }}</div>
            <div class="text-sm text-gray-400">{{ selectedClientForDelete()?.phone }}</div>
            <div class="text-xs text-gray-500">ID: {{ selectedClientForDelete()?.id }}</div>
          </div>
        </div>
        
        <!-- Advertencia -->
        <div class="bg-red-900/20 border border-red-700/50 rounded-xl p-4 mb-4">
          <div class="flex items-start gap-2">
            <svg class="w-5 h-5 text-red-400 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.998-.833-2.732 0L4.732 16.5c-.77.833.192 2.5 1.732 2.5z"/>
            </svg>
            <div>
              <h4 class="font-bold text-red-300">¡Advertencia!</h4>
              <p class="text-sm text-red-200/80">
                @if ((selectedClientForDelete()?.totalAppointments || 0) > 0) {
                  Este cliente tiene {{ selectedClientForDelete()?.totalAppointments }} citas registradas. 
                  No puedes eliminar un cliente con historial de citas.
                } @else {
                  Esta acción eliminará permanentemente al cliente. Esta acción NO se puede deshacer.
                }
              </p>
            </div>
          </div>
        </div>
        
        <!-- Información adicional -->
        <div class="text-sm text-gray-400 space-y-1">
          <p><span class="font-medium">Email:</span> {{ selectedClientForDelete()?.email || 'No registrado' }}</p>
          <p><span class="font-medium">Citas totales:</span> {{ selectedClientForDelete()?.totalAppointments || 0 }}</p>
          <p><span class="font-medium">Última visita:</span> 
            {{ selectedClientForDelete()?.lastVisit ? (utcDate(selectedClientForDelete()!.lastVisit!) | date:'medium') : 'Nunca' }}
          </p>
         <!-- @if (selectedClientForDelete()?.riskAnalysis) {
            <p><span class="font-medium">Nivel de riesgo:</span> 
              <span class="text-xs font-bold px-2 py-0.5 rounded-full ml-1"
                    [class.bg-red-500/20]="selectedClientForDelete()?.riskAnalysis?.color === 'red'"
                    [class.text-red-400]="selectedClientForDelete()?.riskAnalysis?.color === 'red'">
                {{ selectedClientForDelete()?.riskAnalysis?.label }} 
                ({{ selectedClientForDelete()?.riskAnalysis?.score }}%)
              </span>
            </p>
          }-->
        </div>
      </div>
      
      <div class="p-6 border-t border-gray-800 flex justify-between gap-3 bg-gray-900 rounded-b-3xl">
        <button (click)="closeClientDeleteModal()" 
                class="px-6 py-3 rounded-xl text-gray-400 hover:text-white hover:bg-gray-800 font-medium text-sm">
          Cancelar
        </button>
        
        @if ((selectedClientForDelete()?.totalAppointments || 0) === 0) {
          <button (click)="confirmDeleteClient()" 
                  class="px-8 py-3 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl shadow-lg transition text-sm">
            Eliminar Permanentemente
          </button>
        } @else {
          <button disabled
                  class="px-8 py-3 bg-gray-700 text-gray-400 font-bold rounded-xl cursor-not-allowed text-sm">
            No se puede eliminar (tiene citas)
          </button>
        }
      </div>
    </div>
  </div>
}

      <!-- MODAL NUEVA/EDITAR CITA -->
      @if (isModalOpen()) {
        <div class="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div class="bg-gray-900 rounded-3xl shadow-2xl w-full max-w-lg border border-gray-700 flex flex-col max-h-[90vh]">
            <div class="p-6 border-b border-gray-800 flex justify-between items-center sticky top-0 z-10 bg-gray-900 rounded-t-3xl">
              <h2 class="text-xl font-bold text-white">{{ isEditingAppointment() ? 'Editar Cita' : 'Nueva Cita' }}</h2>
              <button (click)="closeModal()" class="text-gray-400 hover:text-white"><svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg></button>
            </div>
            <div class="p-6 space-y-6 overflow-y-auto custom-scrollbar">
              
              <!-- 1. SERVICIO -->
              <div>
                <label class="block text-xs font-bold text-indigo-400 mb-2 uppercase">1. Servicio</label>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  @for (srv of services(); track srv.id) {
                    <button type="button" (click)="selectService(srv)" 
                         class="p-3 rounded-xl border text-left transition-all relative group"
                         [class.border-indigo-500]="apptForm.ServiceId === srv.id" [class.bg-indigo-600]="apptForm.ServiceId === srv.id" [class.text-white]="apptForm.ServiceId === srv.id"
                         [class.border-gray-700]="apptForm.ServiceId !== srv.id" [class.bg-gray-800]="apptForm.ServiceId !== srv.id" [class.text-gray-300]="apptForm.ServiceId !== srv.id">
                      <div class="font-bold text-sm">{{ srv.name }}</div>
                      <div class="text-xs opacity-80">{{ srv.durationMinutes }} min • {{ srv.price | currency }}</div>
                    </button>
                  }
                </div>
              </div>

              <!-- 2. FECHA Y HORARIOS DISPONIBLES -->
              <div>
                <label class="block text-xs font-bold text-indigo-400 mb-2 uppercase">2. Fecha y Hora</label>
                
                <div class="mb-4">
                   <input type="date" [(ngModel)]="tempDate" (change)="onDateChange()" class="w-full p-3 bg-gray-800 border border-gray-700 rounded-xl text-white focus:border-indigo-500 outline-none">
                </div>

                <!-- LISTA DE HORARIOS (SLOTS) -->
                @if (timeSlots().length > 0) {
                    <div class="grid grid-cols-4 gap-2 max-h-40 overflow-y-auto custom-scrollbar p-1">
                        @for (slot of timeSlots(); track slot.time) {
                            <button type="button" (click)="selectTimeSlot(slot)"
                                    [disabled]="!slot.available"
                                    class="py-2 px-1 rounded-lg text-xs font-bold transition-all border text-center"
                                    [class.bg-indigo-600]="apptForm.StartTime === slot.dateIso"
                                    [class.text-white]="apptForm.StartTime === slot.dateIso"
                                    [class.border-indigo-500]="apptForm.StartTime === slot.dateIso"
                                    [class.bg-gray-800]="apptForm.StartTime !== slot.dateIso && slot.available"
                                    [class.border-gray-700]="apptForm.StartTime !== slot.dateIso && slot.available"
                                    [class.text-gray-300]="apptForm.StartTime !== slot.dateIso && slot.available"
                                    [class.hover:bg-gray-700]="apptForm.StartTime !== slot.dateIso && slot.available"
                                    [class.opacity-30]="!slot.available"
                                    [class.cursor-not-allowed]="!slot.available"
                                    [class.border-transparent]="!slot.available">
                                {{ slot.time }}
                            </button>
                        }
                    </div>
                } @else {
                    <div class="text-center p-4 bg-gray-800/50 rounded-xl border border-gray-700 text-gray-400 text-xs">
                        @if (!apptForm.ServiceId) { Selecciona un servicio primero. }
                        @else if (!tempDate) { Selecciona una fecha. }
                        @else { No hay horarios disponibles o el negocio está cerrado. }
                    </div>
                }
              </div>

              <!-- 3. CLIENTE -->
              @if(!isEditingAppointment()) {
                  <div>
                    <label class="block text-xs font-bold text-indigo-400 mb-2 uppercase">3. Cliente</label>
                    <div class="bg-gray-800 p-1 rounded-xl border border-gray-700 flex mb-3">
                      <button (click)="isNewClient.set(false)" class="flex-1 py-2 text-xs font-bold rounded-lg" [class.bg-indigo-600]="!isNewClient()" [class.text-white]="!isNewClient()" [class.text-gray-500]="isNewClient()">BUSCAR</button>
                      <button (click)="isNewClient.set(true)" class="flex-1 py-2 text-xs font-bold rounded-lg" [class.bg-indigo-600]="isNewClient()" [class.text-white]="isNewClient()" [class.text-gray-500]="!isNewClient()">NUEVO</button>
                    </div>
                    @if (!isNewClient()) {
                      <select [(ngModel)]="apptForm.ClientId" class="w-full p-3 bg-gray-800 border border-gray-700 rounded-xl text-white focus:border-indigo-500 outline-none appearance-none">
                        <option [ngValue]="null">Seleccionar Cliente...</option>
                        @for (client of clients(); track client.id) { <option [ngValue]="client.id">{{ client.name }}</option> }
                      </select>
                    } @else {
                      <div class="space-y-3 animate-fadeIn">
                        <input type="text" [(ngModel)]="apptForm.NewClientName" placeholder="Nombre" class="w-full p-3 bg-gray-800 border border-gray-700 rounded-xl text-white focus:border-indigo-500 outline-none">
                        <input type="tel" [(ngModel)]="apptForm.NewClientPhone" placeholder="Teléfono" class="w-full p-3 bg-gray-800 border border-gray-700 rounded-xl text-white focus:border-indigo-500 outline-none">
                      </div>
                    }
                  </div>
              }

              <!-- Notas -->
              <div>
                <label class="block text-xs font-bold text-indigo-400 mb-2 uppercase">Notas</label>
                <textarea [(ngModel)]="apptForm.Notes" rows="2" class="w-full p-4 bg-gray-800 border border-gray-700 rounded-xl text-white focus:border-indigo-500 outline-none resize-none"></textarea>
              </div>
            </div>
            <div class="p-6 border-t border-gray-800 flex justify-end gap-3 bg-gray-900 rounded-b-3xl sticky bottom-0">
              <button (click)="closeModal()" class="px-6 py-3 rounded-xl text-gray-400 hover:text-white hover:bg-gray-800 font-medium text-sm">Cancelar</button>
              <button (click)="saveAppointment()" 
                      [disabled]="!isValidForm()" 
                      class="px-8 py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-xl shadow-lg transition text-sm">
                  {{ isEditingAppointment() ? 'Guardar Cambios' : 'Agendar' }}
              </button>
            </div>
          </div>
        </div>
      }

      <!-- MODAL DISPONIBILIDAD -->
      @if (isAvailabilityModalOpen()) {
          <div class="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div class="bg-gray-900 rounded-3xl shadow-2xl w-full max-w-2xl border border-gray-700 flex flex-col max-h-[90vh]">
             <div class="p-6 border-b border-gray-800 flex justify-between items-center sticky top-0 z-10 bg-gray-900 rounded-t-3xl">
              <h2 class="text-xl font-bold text-white">Horario de Atención</h2>
              <button (click)="isAvailabilityModalOpen.set(false)" class="text-gray-400 hover:text-white"><svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg></button>
            </div>
            
            <div class="p-6 overflow-y-auto custom-scrollbar space-y-4">
                @for (day of availabilitySchedule(); track day.dayOfWeek) {
                    <div class="flex items-center justify-between bg-gray-800/50 p-4 rounded-xl border border-gray-700" [class.opacity-50]="day.isClosed">
                        <div class="flex items-center gap-4 w-1/3">
                            <div class="relative inline-block w-12 mr-2 align-middle select-none transition duration-200 ease-in">
                                <input type="checkbox" [id]="'toggle-'+day.dayOfWeek" class="toggle-checkbox absolute block w-6 h-6 rounded-full bg-white border-4 appearance-none cursor-pointer transition-transform duration-200 ease-in-out" 
                                       [checked]="!day.isClosed" (change)="day.isClosed = !day.isClosed"
                                       [class.translate-x-full]="!day.isClosed" [class.border-indigo-600]="!day.isClosed">
                                <label [for]="'toggle-'+day.dayOfWeek" class="toggle-label block overflow-hidden h-6 rounded-full bg-gray-700 cursor-pointer" [class.bg-indigo-600]="!day.isClosed"></label>
                            </div>
                            <span class="font-bold text-sm w-24">{{ weekDayLabels[day.dayOfWeek] }}</span>
                        </div>
                        <div class="flex items-center gap-2 w-2/3 justify-end">
                            @if (!day.isClosed) {
                                <input type="time" [(ngModel)]="day.startTime" class="bg-gray-900 border border-gray-600 rounded-lg p-2 text-sm text-white focus:border-indigo-500 outline-none">
                                <span class="text-gray-500">-</span>
                                <input type="time" [(ngModel)]="day.endTime" class="bg-gray-900 border border-gray-600 rounded-lg p-2 text-sm text-white focus:border-indigo-500 outline-none">
                            } @else { <span class="text-sm text-gray-500 italic">Cerrado</span> }
                        </div>
                    </div>
                }
            </div>
            <div class="p-6 border-t border-gray-800 flex justify-end gap-3 bg-gray-900 rounded-b-3xl">
              <button (click)="isAvailabilityModalOpen.set(false)" class="px-6 py-3 rounded-xl text-gray-400 hover:text-white hover:bg-gray-800 font-medium text-sm">Cancelar</button>
              <button (click)="saveAvailability()" class="px-8 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-lg transition text-sm">Guardar Horario</button>
            </div>
          </div>
         </div>
      }

    </div>
  `,
  styles: [`
    .custom-scrollbar::-webkit-scrollbar { width: 4px; }
    .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
    .custom-scrollbar::-webkit-scrollbar-thumb { background: #4b5563; border-radius: 10px; }
    .animate-fadeIn { animation: fadeIn 0.2s ease-out forwards; }
    @keyframes fadeIn { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
    .bg-gray-900_50 { background-color: rgba(17, 24, 39, 0.5); }
    .bg-indigo-900_50 { background-color: rgba(67, 56, 202, 0.5); }
    .toggle-checkbox:checked { right: 0; border-color: #4f46e5; }
    .toggle-checkbox:checked + .toggle-label { background-color: #4f46e5; }
    .translate-x-full { transform: translateX(100%); }
    .risk-badge-red { background-color: rgba(239, 68, 68, 0.2); color: #fca5a5; border-color: rgba(239, 68, 68, 0.3); }
    .risk-badge-yellow { background-color: rgba(234, 179, 8, 0.2); color: #fde047; border-color: rgba(234, 179, 8, 0.3); }
    .risk-badge-green { background-color: rgba(34, 197, 94, 0.2); color: #86efac; border-color: rgba(34, 197, 94, 0.3); }
    .risk-badge-blue { background-color: rgba(59, 130, 246, 0.2); color: #93c5fd; border-color: rgba(59, 130, 246, 0.3); }
    .risk-badge-gray { background-color: rgba(107, 114, 128, 0.2); color: #d1d5db; border-color: rgba(107, 114, 128, 0.3); }
   /* TABLA MEJORADA */
    .client-table {
        min-width: 100%;
        table-layout: fixed;
    }
    
    .client-table th {
        position: sticky;
        top: 0;
        background-color: #111827;
        z-index: 10;
        padding: 1rem;
        text-align: left;
        font-size: 0.75rem;
        letter-spacing: 0.05em;
    }
    
    .client-table td {
        padding: 1rem;
        vertical-align: middle;
        border-bottom: 1px solid #374151;
    }
    
    .client-table tr:hover {
        background-color: rgba(31, 41, 55, 0.5);
    }
    
    /* COLUMNAS CON ANCHOS ESPECÍFICOS */
    .client-table th:nth-child(1) { width: 25%; } /* CLIENTE */
    .client-table th:nth-child(2) { width: 20%; } /* CONTACTO */
    .client-table th:nth-child(3) { width: 10%; } /* TOTAL CITAS */
    .client-table th:nth-child(4) { width: 15%; } /* NIVEL DE RIESGO */
    .client-table th:nth-child(5) { width: 15%; } /* ÚLTIMA VISITA */
    .client-table th:nth-child(6) { width: 15%; } /* ACCIONES */
    
    /* CELDAS DE CONTACTO */
    .contact-cell {
        min-width: 0;
    }
    
    .contact-phone {
        font-family: 'SF Mono', Monaco, Consolas, monospace;
        font-size: 0.875rem;
    }
    
    .contact-email {
        display: block;
        font-size: 0.75rem;
        color: #9CA3AF;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 200px;
    }
    
    /* BADGE DE CITAS */
    .appointment-badge {
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
        background-color: #374151;
        padding: 0.25rem 0.75rem;
        border-radius: 9999px;
        font-size: 0.875rem;
    }
    
    /* BADGE DE RIESGO */
    .risk-badge {
        display: inline-block;
        padding: 0.25rem 0.75rem;
        border-radius: 9999px;
        font-size: 0.75rem;
        font-weight: 600;
        text-align: center;
        white-space: nowrap;
    }
    
    /* GRUPO DE BOTONES DE ACCIONES */
    .action-buttons {
        display: flex;
        gap: 0.5rem;
        justify-content: flex-end;
        flex-wrap: wrap;
    }
    
    .action-btn {
        padding: 0.375rem 0.75rem;
        border-radius: 0.5rem;
        font-size: 0.75rem;
        font-weight: 500;
        transition: all 0.2s;
        white-space: nowrap;
    }
    
    /* ESTILOS RESPONSIVOS */
    @media (max-width: 1280px) {
        .client-table-container {
            overflow-x: auto;
        }
        
        .client-table {
            min-width: 1200px;
        }
    }
    
    @media (max-width: 768px) {
        .client-table th,
        .client-table td {
            padding: 0.75rem 0.5rem;
        }
        
        .action-buttons {
            flex-direction: column;
        }
        
        .action-btn {
            width: 100%;
            text-align: center;
        }
    }
    
    /* ESTILOS PARA EMAILS LARGOS */
    .email-tooltip {
        position: relative;
    }
    
    .email-tooltip:hover::after {
        content: attr(data-email);
        position: absolute;
        bottom: 100%;
        left: 0;
        background: #1F2937;
        color: white;
        padding: 0.5rem;
        border-radius: 0.375rem;
        font-size: 0.75rem;
        white-space: nowrap;
        z-index: 100;
        border: 1px solid #4B5563;
    }
  `]
})
export class OwnerDashboardComponent implements OnInit {
  private http = inject(HttpClient);
  private apiUrl = 'https://localhost:7191/api/Business';

  // SEÑALES PRINCIPALES
  businessInfo = signal<any>(null);
  services = signal<Service[]>([]);
  appointments = signal<Appointment[]>([]);
  clients = signal<Client[]>([]);
  clientsLoading = signal(false);
  totalClientsFromBackend = signal(0);

  // En la sección de señales, añade:
currentPage = signal(1);
itemsPerPage = signal<number>(10);
// En la sección de señales, añade:
isClientEditModalOpen = signal(false);
isClientDeleteModalOpen = signal(false);
selectedClientForEdit = signal<Client | null>(null);
selectedClientForDelete = signal<Client | null>(null);
clientEditForm = { name: '', phone: '', email: '' };
  // NAVEGACIÓN
  currentTab = signal<'dashboard' | 'clients'>('dashboard');

  // CRM Y BÚSQUEDA
  clientSearch = signal('');
  selectedClientForHistory = signal<Client | null>(null);
  clientHistory = signal<ClientHistoryItem[]>([]);
  clientHistoryLoading = signal(false);

  // APPOINTMENTS PENDIENTES
  pendingAppointments = computed(() => {
    return this.appointments().filter(a => a.status === 'pending')
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
  });
  displayStartIndex = computed(() => {
    return (this.currentPage() - 1) * this.itemsPerPage() + 1;
  });
displayEndIndex = computed(() => {
  return Math.min(this.currentPage() * this.itemsPerPage(), this.totalClientsFromBackend());
});
  // SERVICIOS
  isEditingService = signal(false);
  serviceForm = { id: 0, name: '', description: '', durationMinutes: 30, price: 0 };

  // CALENDARIO
  weekDays = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  weekDayLabels = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  viewDate = signal(new Date());
  selectedDate = signal(new Date());
  
  calendarDays = computed(() => {
    const year = this.viewDate().getFullYear();
    const month = this.viewDate().getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const days: CalendarDay[] = [];
    
    for (let i = 0; i < firstDay.getDay(); i++) {
      days.push({ 
        date: new Date(), 
        dayNumber: 0, 
        isCurrentMonth: false, 
        isToday: false, 
        isSelected: false, 
        appointmentCount: 0 
      });
    }
    
    const todayStr = new Date().toDateString();
    const selStr = this.selectedDate().toDateString();
    
    for (let i = 1; i <= lastDay.getDate(); i++) {
      const date = new Date(year, month, i);
      const count = this.appointments().filter(a => 
        new Date(a.startTime).toDateString() === date.toDateString()
      ).length;
      days.push({ 
        date, 
        dayNumber: i, 
        isCurrentMonth: true, 
        isToday: date.toDateString() === todayStr, 
        isSelected: date.toDateString() === selStr, 
        appointmentCount: count 
      });
    }
    return days;
  });
// ====================
// PAGINACIÓN
// ====================

changePage(page: number) {
  if (page >= 1 && page <= this.totalPages()) {
    this.currentPage.set(page);
    // Desplazar hacia arriba cuando cambias de página
    window.scrollTo({ top: 0, behavior: 'smooth' });
        this.loadClients(); // 👈 AÑADIR ESTA LÍNEA

  }
}

getPageNumbers(): (number | string)[] {
  const total = this.totalPages();
  const current = this.currentPage();
  const pages: (number | string)[] = [];
  
  if (total <= 7) {
    // Mostrar todas las páginas
    for (let i = 1; i <= total; i++) {
      pages.push(i);
    }
  } else {
    // Lógica para mostrar páginas con ellipsis
    if (current <= 4) {
      for (let i = 1; i <= 5; i++) pages.push(i);
      pages.push('...');
      pages.push(total);
    } else if (current >= total - 3) {
      pages.push(1);
      pages.push('...');
      for (let i = total - 4; i <= total; i++) pages.push(i);
    } else {
      pages.push(1);
      pages.push('...');
      pages.push(current - 1);
      pages.push(current);
      pages.push(current + 1);
      pages.push('...');
      pages.push(total);
    }
  }
  
  return pages;
}

onItemsPerPageChange(value: number) {
  this.itemsPerPage.set(value);
  this.currentPage.set(1); // Resetear a la primera página
  this.loadClients(); // Recargar clientes con el nuevo tamaño de página
}

// Modifica el método clearSearch para resetear la página


// Añade este método para resetear la página cuando se busque
onSearchChange(searchTerm: string) {
  this.clientSearch.set(searchTerm);
  this.currentPage.set(1); // Resetear a página 1
  this.loadClients(); // 👈 AHORA SÍ recarga desde el backend con búsqueda
}

clearSearch() {
  this.clientSearch.set('');
  this.currentPage.set(1);
  this.loadClients(); // 👈 Recargar sin búsqueda
}
  selectedDayAppointments = computed(() => {
    const selStr = this.selectedDate().toDateString();
    return this.appointments()
    .filter(a => new Date(a.startTime).toDateString() === selStr)
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
  });

  // BÚSQUEDA DE CLIENTES - VERSIÓN CORREGIDA
  // Reemplaza la señal filteredClients por estas tres señales:
// Los clientes ya vienen filtrados y paginados del backend
// Los clientes ya vienen filtrados y paginados del backend
filteredClients = computed(() => {
  return this.clients();
});

paginatedClients = computed(() => {
  return this.clients(); // Ya viene paginado del backend
});

totalPages = computed(() => {
  return Math.ceil(this.totalClientsFromBackend() / this.itemsPerPage());
});


  // MODAL DE CITAS
  isModalOpen = signal(false);
  isNewClient = signal(true);
  isEditingAppointment = signal(false);
  editingAppointmentId = 0;
  editingAppointmentClientName = '';
  tempDate: string = '';
  timeSlots = signal<TimeSlot[]>([]);
  
  apptForm: CreateAppointmentDto = { 
    ServiceId: 0, 
    StartTime: '', 
    ClientId: undefined, 
    NewClientName: '', 
    NewClientPhone: '', 
    NewClientEmail: '', 
    Notes: '' 
  };

  // MODAL DE DISPONIBILIDAD
  isAvailabilityModalOpen = signal(false);
  availabilitySchedule = signal<Availability[]>([]);

  ngOnInit() { 
    this.loadDashboard();
    this.loadAvailability();
    this.loadClients();
  }

  // ====================
  // MÉTODOS HTTP
  // ====================
  private getHeaders() { 
    const token = localStorage.getItem('jwt_token');
    console.log('Token usado en headers:', token ? 'Presente' : 'Ausente');
    return { 
      headers: new HttpHeaders({ 
        'Authorization': `Bearer ${token}`, 
        'Content-Type': 'application/json' 
      }) 
    }; 
  }

  loadDashboard() {
    const opts = this.getHeaders();
    this.http.get(`${this.apiUrl}/profile`, opts).subscribe(res => this.businessInfo.set(res));
    this.http.get<Service[]>(`${this.apiUrl}/services`, opts).subscribe(res => this.services.set(res));

  }
  // Nueva función para cargar citas bajo demanda
loadAppointmentsForMonth(date: Date) {
    const month = date.getMonth() + 1; // JavaScript es 0-11, Backend espera 1-12
    const year = date.getFullYear();
    
    const opts = this.getHeaders();
    // Enviamos los parámetros a la API
    this.http.get<Appointment[]>(`${this.apiUrl}/appointments?month=${month}&year=${year}`, opts)
        .subscribe({
            next: (res) => {
                console.log(`Citas cargadas para ${month}/${year}:`, res.length);
                this.appointments.set(res);
                // No actualizamos viewDate aquí para evitar loops
            },
            error: (e) => console.error("Error cargando citas", e)
        });
}
loadClients() {
  this.clientsLoading.set(true);
  const page = this.currentPage();
  const pageSize = this.itemsPerPage();
  const search = this.clientSearch().trim();
  
  // Construir URL con o sin búsqueda
  let url = `${this.apiUrl}/clients?page=${page}&pageSize=${pageSize}`;
  if (search) {
    url = `${this.apiUrl}/clients/search?searchTerm=${encodeURIComponent(search)}&page=${page}&pageSize=${pageSize}`;
  }
  
  this.http.get<any>(url, this.getHeaders()).subscribe({
    next: (res) => {
      console.log('✅ Clientes recibidos del backend:', res.data.length);
      console.log('📊 Paginación:', res.pagination);
      
      this.clients.set(res.data);
      this.totalClientsFromBackend.set(res.pagination.totalItems);
      this.clientsLoading.set(false);
    },
    error: (err) => {
      console.error('❌ Error cargando clientes:', err);
      this.clientsLoading.set(false);
    }
  });
}
// ====================
// CRUD CLIENTES
// ====================

// Abrir modal para editar cliente
openEditClientModal(client: Client) {
  this.selectedClientForEdit.set(client);
  this.clientEditForm = {
    name: client.name,
    phone: client.phone,
    email: client.email || ''
  };
  this.isClientEditModalOpen.set(true);
}

// Guardar cambios del cliente
saveClient() {
  const client = this.selectedClientForEdit();
  if (!client) return;

  const dto: UpdateClientDto = {
    name: this.clientEditForm.name,
    phone: this.clientEditForm.phone,
    email: this.clientEditForm.email || undefined
  };

  this.http.put(
    `${this.apiUrl}/clients/${client.id}`, 
    dto, 
    this.getHeaders()
  ).subscribe({
    next: () => {
      this.isClientEditModalOpen.set(false);
      this.selectedClientForEdit.set(null);
      this.loadClients(); // Recargar lista
      alert('Cliente actualizado exitosamente');
    },
    error: (err) => {
      alert(err.error?.message || 'Error al actualizar cliente');
    }
  });
}

// Abrir modal para eliminar cliente
openDeleteClientModal(client: Client) {
  this.selectedClientForDelete.set(client);
  this.isClientDeleteModalOpen.set(true);
}

// Confirmar eliminación
confirmDeleteClient() {
  const client = this.selectedClientForDelete();
  if (!client) return;

  this.http.delete(
    `${this.apiUrl}/clients/${client.id}`, 
    this.getHeaders()
  ).subscribe({
    next: () => {
      this.isClientDeleteModalOpen.set(false);
      this.selectedClientForDelete.set(null);
      this.loadClients(); // Recargar lista
      alert('Cliente eliminado exitosamente');
    },
    error: (err) => {
      alert(err.error?.message || 'Error al eliminar cliente');
    }
  });
}

// Cerrar modales
closeClientEditModal() {
  this.isClientEditModalOpen.set(false);
  this.selectedClientForEdit.set(null);
}

closeClientDeleteModal() {
  this.isClientDeleteModalOpen.set(false);
  this.selectedClientForDelete.set(null);
}
  loadAvailability() {
    this.http.get<Availability[]>(`${this.apiUrl}/availability`, this.getHeaders()).subscribe(data => {
      const fullSchedule: Availability[] = [];
      for(let i = 0; i < 7; i++) {
        const existing = data.find(d => d.dayOfWeek === i);
        fullSchedule.push(existing || { 
          dayOfWeek: i, 
          isClosed: true, 
          startTime: '09:00', 
          endTime: '18:00' 
        });
      }
      this.availabilitySchedule.set(fullSchedule);
    });
  }

  // ====================
  // CRM Y BÚSQUEDA
  // ====================


  getInitials(name: string): string {
    if (!name) return '?';
    return name.charAt(0).toUpperCase();
  }

  openClientHistory(client: Client) {
    this.selectedClientForHistory.set(client);
    this.clientHistoryLoading.set(true);
    this.http.get<ClientHistoryItem[]>(
      `${this.apiUrl}/clients/${client.id}/history`, 
      this.getHeaders()
    ).subscribe({
      next: (data) => {
        console.log('Historial cargado:', data.length);
        this.clientHistory.set(data);
        this.clientHistoryLoading.set(false);
      },
      error: (err) => {
        console.error('Error cargando historial:', err);
        this.clientHistoryLoading.set(false);
      }
    });
  }

  createAppointmentForClient(client: Client) {
    this.selectedClientForHistory.set(null);
    this.openAppointmentModal();
    
    // Preseleccionar el cliente en el formulario
    setTimeout(() => {
      this.isNewClient.set(false);
      this.apptForm.ClientId = client.id;
    }, 100);
  }

  // ====================
  // SERVICIOS
  // ====================
  saveService() {
    const method = this.isEditingService() ? 'put' : 'post';
    const url = this.isEditingService() ? 
      `${this.apiUrl}/services/${this.serviceForm.id}` : 
      `${this.apiUrl}/services`;
    
    this.http.request(method, url, { 
      body: this.serviceForm, 
      ...this.getHeaders() 
    }).subscribe(() => { 
      this.loadDashboard(); 
      this.cancelEditService(); 
    });
  }

  startEditingService(srv: Service) { 
    this.isEditingService.set(true); 
    this.serviceForm = { ...srv, description: srv.description || '' }; 
  }

  cancelEditService() { 
    this.isEditingService.set(false); 
    this.serviceForm = { id: 0, name: '', description: '', durationMinutes: 30, price: 0 }; 
  }

  deleteService(srv: Service) { 
    if(confirm(`¿Borrar ${srv.name}?`)) {
      this.http.delete(`${this.apiUrl}/services/${srv.id}`, this.getHeaders()).subscribe({ 
        next: () => this.loadDashboard(), 
        error: (e) => alert(e.error) 
      });
    }
  }
// ====================
// NUEVO CLIENTE
// ====================

// Señal para modal de nuevo cliente
isNewClientModalOpen = signal(false);

// Abrir modal para nuevo cliente
openNewClientModal() {
  this.clientEditForm = {
    name: '',
    phone: '',
    email: ''
  };
  this.isNewClientModalOpen.set(true);
}

// Crear nuevo cliente
createNewClient() {
  if (!this.clientEditForm.name || !this.clientEditForm.phone) {
    alert('Nombre y teléfono son requeridos');
    return;
  }

  const dto: UpdateClientDto = {
    name: this.clientEditForm.name,
    phone: this.clientEditForm.phone,
    email: this.clientEditForm.email || undefined
  };

  // Nota: Necesitas crear el endpoint POST /api/Business/clients en el backend
  this.http.post(
    `${this.apiUrl}/clients`, 
    dto, 
    this.getHeaders()
  ).subscribe({
    next: () => {
      this.isNewClientModalOpen.set(false);
      this.loadClients(); // Recargar lista
      alert('Cliente creado exitosamente');
    },
    error: (err) => {
      alert(err.error?.message || 'Error al crear cliente');
    }
  });
}

// Cerrar modal nuevo cliente
closeNewClientModal() {
  this.isNewClientModalOpen.set(false);
}
  // ====================
  // CALENDARIO
  // ====================
  changeMonth(delta: number) { 
    const d = new Date(this.viewDate()); 
    d.setMonth(d.getMonth() + delta); 
    this.viewDate.set(d); 
    this.loadAppointmentsForMonth(d);
  }

  goToToday() { 
    const now = new Date(); 
    this.viewDate.set(now); 
    this.selectedDate.set(now); 
    this.loadAppointmentsForMonth(now);
  }

  selectDate(date: Date) { 
    this.selectedDate.set(date); 
    this.tempDate = date.toISOString().split('T')[0]; 
  }

  // ====================
  // CITAS
  // ====================
  openAppointmentModal() {
    this.loadClients();
    this.isEditingAppointment.set(false);
    this.apptForm = { 
      ServiceId: 0, 
      StartTime: '', 
      ClientId: undefined, 
      NewClientName: '', 
      NewClientPhone: '', 
      NewClientEmail: '', 
      Notes: '' 
    };
    
    const baseDate = this.selectedDate() || new Date();
    this.tempDate = baseDate.toISOString().split('T')[0];
    this.timeSlots.set([]);
    this.isModalOpen.set(true);
  }

  editAppointment(app: Appointment) {
    this.isEditingAppointment.set(true);
    this.editingAppointmentId = app.id;
    this.editingAppointmentClientName = app.client?.name || 'Cliente';
    
    const dateObj = this.utcDate(app.startTime);
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');

    this.tempDate = `${year}-${month}-${day}`;
    this.apptForm = { 
      ServiceId: app.service?.id || 0, 
      StartTime: app.startTime, 
      Notes: app.notes 
    };
    this.generateTimeSlots();
    this.isModalOpen.set(true);
  }

  saveAppointment() {
    if (this.isEditingAppointment()) {
      this.http.put(
        `${this.apiUrl}/appointments/${this.editingAppointmentId}`, 
        this.apptForm, 
        this.getHeaders()
      ).subscribe({ 
        next: () => { 
          this.closeModal(); 
          this.loadDashboard(); 
        }, 
        error: (e) => alert(e.message) 
      });
    } else {
      if (!this.isNewClient()) { 
        this.apptForm.NewClientName = undefined; 
        this.apptForm.NewClientPhone = undefined; 
      } else { 
        this.apptForm.ClientId = undefined; 
      }
      this.http.post(
        `${this.apiUrl}/appointments`, 
        this.apptForm, 
        this.getHeaders()
      ).subscribe({ 
        next: () => { 
          this.closeModal(); 
          this.loadDashboard(); 
        }, 
        error: (e) => alert(e.error?.message || e.message) 
      });
    }
  }

  // Pending Appointments Actions
  confirmAppointment(app: Appointment) {
    // Cambiar el estado a 'confirmed'
    this.http.patch(
      `${this.apiUrl}/appointments/${app.id}/status`,
      { status: 'confirmed' },
      this.getHeaders()
    ).subscribe({
      next: () => {
        this.loadDashboard();
        alert('Cita confirmada exitosamente');
      },
      error: (e) => alert(e.error?.message || e.message)
    });
  }

  rejectWithWhatsApp(app: Appointment) {
    if (!app.client?.phone) { 
      alert('El cliente no tiene teléfono'); 
      return; 
    }
    const phone = app.client.phone.replace(/\D/g, '');
    const text = `Hola ${app.client.name}, lamentablemente no puedo atenderte a las ${new Date(app.startTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}. ¿Te parece si reagendamos?`;
    const url = `https://wa.me/521${phone}?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  }
 cancelAppointment(app: Appointment, event: Event) {
    event.stopPropagation();
    if(confirm('¿Marcar esta cita como CANCELADA? (Esto afectará el historial del cliente)')) {
      this.http.patch(
        `${this.apiUrl}/appointments/${app.id}/status`, 
        { status: 'cancelled' }, 
        this.getHeaders()
      ).subscribe({
        next: () => {
          alert('Cita cancelada.');
          this.loadDashboard();
        },
        error: (e) => alert('Error al cancelar')
      });
    }
  }

  deleteAppointment(app: Appointment, event: Event) {
    event.stopPropagation();
    if(confirm('¿Borrar cita?')) {
      this.http.delete(
        `${this.apiUrl}/appointments/${app.id}`, 
        this.getHeaders()
      ).subscribe(() => this.loadDashboard());
    }
  }

  closeModal() { 
    this.isModalOpen.set(false); 
  }

  // ====================
  // TIME SLOTS
  // ====================
  selectService(srv: Service) { 
    this.apptForm.ServiceId = srv.id; 
    this.generateTimeSlots();
  }

  onDateChange() {
    this.generateTimeSlots();
  }

  selectTimeSlot(slot: TimeSlot) {
    if (!slot.available) return;
    this.apptForm.StartTime = slot.dateIso;
  }

  generateTimeSlots() {
    if (!this.tempDate || !this.apptForm.ServiceId) return;

    const [year, month, day] = this.tempDate.split('-').map(Number);
    const selectedDateObj = new Date(year, month - 1, day);
    const dayOfWeek = selectedDateObj.getDay();
    
    const schedule = this.availabilitySchedule().find(d => d.dayOfWeek === dayOfWeek);
    if (!schedule || schedule.isClosed) {
      this.timeSlots.set([]);
      return;
    }

    const service = this.services().find(s => s.id === this.apptForm.ServiceId);
    const duration = service ? service.durationMinutes : 30;

    const slots: TimeSlot[] = [];
    
    const [startH, startM] = schedule.startTime.split(':').map(Number);
    const [endH, endM] = schedule.endTime.split(':').map(Number);
    
    let current = new Date(selectedDateObj);
    current.setHours(startH, startM, 0, 0);
    
    const endTime = new Date(selectedDateObj);
    endTime.setHours(endH, endM, 0, 0);

    while (current < endTime) {
      const slotEnd = new Date(current.getTime() + duration * 60000);
      
      if (slotEnd > endTime) break;

      const isOverlapping = this.appointments().some(app => {
        if (this.isEditingAppointment() && app.id === this.editingAppointmentId) return false;
        if (app.status === 'cancelled') return false;
        
        const appStart = this.utcDate(app.startTime).getTime();
        const appEnd = this.utcDate(app.endTime).getTime();
        const thisStart = current.getTime();
        const thisEnd = slotEnd.getTime();

        return (thisStart < appEnd && thisEnd > appStart);
      });

      const timeString = current.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
      
      slots.push({
        time: timeString,
        dateIso: current.toISOString(),
        available: !isOverlapping
      });

      current = new Date(current.getTime() + 30 * 60000);
    }

    this.timeSlots.set(slots);
  }

  isValidForm() { 
    if (!this.apptForm.ServiceId || !this.apptForm.StartTime) return false;
    if (!this.isEditingAppointment() && this.isNewClient()) {
      return !!this.apptForm.NewClientName && !!this.apptForm.NewClientPhone;
    }
    if (!this.isEditingAppointment()) return !!this.apptForm.ClientId;
    return true;
  }


  

  // ====================
  // DISPONIBILIDAD
  // ====================
  openAvailabilityModal() { 
    this.isAvailabilityModalOpen.set(true); 
    this.loadAvailability(); 
  }

  saveAvailability() { 
    this.http.post(
      `${this.apiUrl}/availability`, 
      this.availabilitySchedule(), 
      this.getHeaders()
    ).subscribe(() => { 
      alert('Horario guardado'); 
      this.isAvailabilityModalOpen.set(false); 
    }); 
  }

  // ====================
  // UTILIDADES
  // ====================
  utcDate(dateStr: string): Date {
    if (dateStr && !dateStr.endsWith('Z')) return new Date(dateStr + 'Z');
    return new Date(dateStr);
  }
// En el componente
goToPage(page: string | number) {
  if (typeof page === 'number') {
    this.changePage(page);
  }
}
  getTodaysAppointments() { 
    const t = new Date().toDateString(); 
    return this.appointments().filter(a => new Date(a.startTime).toDateString() === t); 
  }

  getMonthlyRevenue() { 
    const m = new Date().getMonth(), y = new Date().getFullYear(); 
    return this.appointments().filter(a => { 
      const d = new Date(a.startTime); 
      return d.getMonth() === m && d.getFullYear() === y && a.status === 'confirmed'; 
    }).reduce((t, a) => t + (a.service?.price || 0), 0); 
  }

  getStatusText(status: string) { 
    switch(status) { 
      case 'confirmed': return 'Confirmada'; 
      case 'pending': return 'Pendiente'; 
      case 'cancelled': return 'Cancelada'; 
      case 'completed': return 'Completada'; 
      default: return status; 
    } 
  }
// Añade este método en la clase:

  getStatusClass(status: string) { 
    switch(status) { 
      case 'confirmed': return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'; 
      case 'pending': return 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30'; 
      case 'cancelled': return 'bg-red-500/20 text-red-300 border-red-500/30'; 
      case 'completed': return 'bg-blue-500/20 text-blue-300 border-blue-500/30'; 
      default: return 'bg-gray-500/20 text-gray-300'; 
    } 
  }
}
