import { Component, inject, signal, OnInit, computed } from '@angular/core';
import { CommonModule, DatePipe, CurrencyPipe } from '@angular/common';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router'; 

interface PublicService { 
  id: number; 
  name: string; 
  durationMinutes: number; 
  price: number; 
  category?: string;
}

interface PublicAvailability { 
  dayOfWeek: number; 
  isClosed: boolean; 
  startTime: string; 
  endTime: string; 
}

interface PublicBusiness {
  id: number;
  name: string;
  address: string;
  phone: string;
  logoUrl: string;
  description?: string;
  services: PublicService[];
  availability: PublicAvailability[];
}

interface BookingRequest {
  ServiceId: number;
  StartTime: string;
  NewClientName: string;
  NewClientPhone: string;
  NewClientEmail: string;
  Notes: string;
}

interface TimeSlot {
  time: string; 
  displayTime: string; 
  available: boolean;
  isBooked?: boolean;
}

interface ExistingAppointment {
  id: number;
  startTime: string; // UTC del backend
  endTime: string;   // UTC del backend
  serviceId: number;
  serviceDuration: number;
}

@Component({
  selector: 'app-public-booking',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe, CurrencyPipe, HttpClientModule],
  template: `
    <div class="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex flex-col items-center py-8 px-4 font-sans text-gray-800">
      
      @if (loading()) {
        <div class="flex flex-col items-center justify-center min-h-[60vh]">
          <div class="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600 mb-4"></div>
          <p class="text-blue-600 font-medium text-lg">Cargando negocio...</p>
        </div>
      } 
      @else if (!business()) {
        <div class="text-center max-w-md mx-auto mt-20">
          <div class="w-24 h-24 bg-red-100 text-red-500 rounded-full flex items-center justify-center text-4xl mb-6 mx-auto">⚠️</div>
          <h1 class="text-2xl font-bold text-gray-700 mb-3">Negocio no encontrado</h1>
          <p class="text-gray-500">El enlace puede haber expirado o el negocio no está disponible.</p>
        </div>
      } 
      @else {
        <div class="w-full max-w-4xl">
          
          <!-- Business Header -->
          <div class="bg-white rounded-2xl shadow-lg p-8 mb-8 border border-gray-100">
            <div class="flex flex-col md:flex-row items-center gap-6">
              <div class="w-20 h-20 bg-gradient-to-br from-blue-500 to-purple-600 text-white rounded-2xl flex items-center justify-center text-2xl font-bold shadow-lg">
                {{ business()!.name[0] }}
              </div>
              <div class="text-center md:text-left flex-1">
                <h1 class="text-3xl font-bold text-gray-800 mb-2">{{ business()!.name }}</h1>
                @if (business()!.description) { <p class="text-gray-600 mb-4">{{ business()!.description }}</p> }
                <div class="flex flex-wrap gap-4 justify-center md:justify-start text-sm text-gray-500">
                  <span class="flex items-center gap-2"><svg class="w-4 h-4 text-blue-500" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clip-rule="evenodd"/></svg> {{ business()!.address }}</span>
                  <span class="flex items-center gap-2"><svg class="w-4 h-4 text-blue-500" fill="currentColor" viewBox="0 0 20 20"><path d="M2 3a1 1 0 011-1h2.153a1 1 0 01.986.836l.74 4.435a1 1 0 01-.54 1.06l-1.548.773a11.037 11.037 0 006.105 6.105l.774-1.548a1 1 0 011.059-.54l4.435.74a1 1 0 01.836.986V17a1 1 0 01-1 1h-2C7.82 18 2 12.18 2 5V3z"/></svg> {{ business()!.phone }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Progress Steps -->
          <div class="flex justify-center mb-8">
            <div class="flex items-center space-x-4">
              @for (stepItem of [1,2,3]; track stepItem) {
                <div class="flex items-center">
                  <div [class]="getStepClass(stepItem)" class="w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium transition-all duration-300">{{ stepItem }}</div>
                  @if (stepItem < 3) { <div [class]="getConnectorClass(stepItem)" class="w-12 h-1 mx-2 transition-all duration-300"></div> }
                </div>
              }
            </div>
          </div>

          <!-- Main Card -->
          <div class="bg-white rounded-2xl shadow-lg overflow-hidden border border-gray-100">
            
            <!-- STEP 1: Service Selection -->
            @if (step() === 1) {
              <div class="p-8">
                <div class="text-center mb-8">
                  <h2 class="text-2xl font-bold text-gray-800 mb-2">Selecciona un Servicio</h2>
                  <p class="text-gray-600">Elige el servicio que mejor se adapte a tus necesidades</p>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  @for (service of business()!.services; track service.id) {
                    <div (click)="selectService(service)" class="border-2 border-gray-100 rounded-xl p-6 cursor-pointer transition-all duration-300 hover:border-blue-500 hover:shadow-lg hover:scale-105 group bg-white">
                      <div class="flex flex-col h-full">
                        <div class="flex-1">
                          <h3 class="font-bold text-gray-800 group-hover:text-blue-700 text-lg mb-2">{{ service.name }}</h3>
                          @if (service.category) { <span class="inline-block bg-blue-50 text-blue-600 text-xs px-2 py-1 rounded-full mb-3">{{ service.category }}</span> }
                        </div>
                        <div class="flex justify-between items-center mt-4">
                          <span class="text-gray-500 text-sm flex items-center gap-1"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg> {{ service.durationMinutes }} min</span>
                          <span class="text-blue-600 font-bold text-lg">{{ service.price | currency }}</span>
                        </div>
                      </div>
                    </div>
                  }
                </div>
              </div>
            }

            <!-- STEP 2: Date & Time -->
            @if (step() === 2) {
              <div class="p-8">
                <button (click)="step.set(1)" class="text-blue-600 hover:text-blue-700 mb-6 flex items-center gap-2 font-medium transition-colors">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/></svg> Volver a servicios
                </button>

                <div class="max-w-4xl mx-auto">
                  <div class="text-center mb-8">
                    <h2 class="text-2xl font-bold text-gray-800 mb-2">Selecciona Fecha y Hora</h2>
                    <p class="text-gray-600">Has seleccionado: <strong class="text-blue-600">{{ selectedService()?.name }}</strong></p>
                  </div>

                  <div class="mb-8">
                    <label class="block text-sm font-semibold text-gray-700 mb-4 text-center">Selecciona una fecha</label>
                    <div class="flex justify-center">
                      <input type="date" [value]="selectedDate()" (change)="onDateChange($event)" [min]="getTodayDate()"
                             class="p-4 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all text-center font-medium">
                    </div>
                  </div>

                  @if (selectedDate() && availableTimeSlots().length > 0) {
                    <div class="mb-8">
                      <label class="block text-sm font-semibold text-gray-700 mb-4 text-center">Horarios disponibles - {{ getLocalDayName() }}</label>
                      
                      <div class="text-center mb-6">
                        <div class="bg-blue-50 inline-flex items-center gap-2 px-4 py-2 rounded-full border border-blue-200">
                          <svg class="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>
                          <span class="text-blue-700 font-medium">{{ getSelectedDateDisplay() }}</span>
                        </div>
                      </div>

                      <div class="flex justify-center gap-4 mb-4 text-sm">
                        <div class="flex items-center gap-2"><div class="w-4 h-4 bg-green-100 border-2 border-green-500 rounded"></div><span class="text-gray-600">Disponible</span></div>
                        <div class="flex items-center gap-2"><div class="w-4 h-4 bg-red-100 border-2 border-red-300 rounded opacity-50"></div><span class="text-gray-600">Ocupado</span></div>
                      </div>

                      <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 max-h-96 overflow-y-auto p-2">
                        @for (slot of availableTimeSlots(); track slot.time) {
                          <button type="button" (click)="selectTimeSlot(slot)" [disabled]="!slot.available || slot.isBooked" [class]="getTimeSlotClass(slot)"
                                  class="p-3 rounded-xl border-2 text-sm font-medium transition-all duration-200 transform hover:scale-105 relative">
                            {{ slot.displayTime }}
                            @if (slot.isBooked) { <div class="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full"></div> }
                          </button>
                        }
                      </div>
                      
                      <div class="text-center mt-4">
                        <p class="text-gray-600 text-sm">{{ getAvailableSlotsCount() }} de {{ availableTimeSlots().length }} horarios disponibles</p>
                      </div>
                    </div>
                  }

                  @if (selectedDate() && availableTimeSlots().length === 0 && !loadingSlots()) {
                    <div class="text-center py-8">
                      <div class="w-16 h-16 bg-gray-100 text-gray-400 rounded-full flex items-center justify-center mx-auto mb-4"><svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg></div>
                      <p class="text-gray-500 font-medium">No hay horarios disponibles para el {{ getLocalDayName() }}</p>
                      <p class="text-gray-400 text-sm mt-1">Horario: {{ getBusinessHoursForSelectedDate() }}</p>
                      <p class="text-gray-400 text-sm">Por favor selecciona otra fecha</p>
                    </div>
                  }

                  @if (loadingSlots()) {
                    <div class="text-center py-8">
                      <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
                      <p class="text-gray-500">Buscando horarios disponibles...</p>
                    </div>
                  }

                  @if (selectedTimeSlot()) {
                    <div class="text-center mb-8">
                      <div class="bg-green-50 border border-green-200 rounded-2xl p-4 inline-block">
                        <p class="text-green-700 font-medium flex items-center justify-center gap-2">
                          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>
                          Horario seleccionado: <strong class="text-green-800">{{ selectedTimeSlot()!.displayTime }}</strong>
                        </p>
                      </div>
                    </div>
                  }

                  <div class="text-center">
                    <button (click)="goToStep3()" [disabled]="!selectedTimeSlot()"
                            class="bg-blue-600 text-white px-8 py-4 rounded-xl font-semibold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 shadow-lg hover:shadow-xl transform hover:scale-105">
                      Continuar con mis datos
                    </button>
                  </div>
                </div>
              </div>
            }

            <!-- STEP 3: Client Information -->
            @if (step() === 3) {
              <div class="p-8">
                <button (click)="step.set(2)" class="text-blue-600 hover:text-blue-700 mb-6 flex items-center gap-2 font-medium transition-colors">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/></svg> Volver a fecha y hora
                </button>

                <div class="max-w-2xl mx-auto">
                  <div class="text-center mb-8">
                    <h2 class="text-2xl font-bold text-gray-800 mb-2">Tus Datos</h2>
                    <p class="text-gray-600">Completa tu información para confirmar la reserva</p>
                  </div>

                  <div class="bg-blue-50 border border-blue-200 rounded-2xl p-6 mb-8">
                    <h3 class="font-semibold text-blue-800 mb-3 text-lg">Resumen de tu cita</h3>
                    <div class="space-y-2">
                      <div class="flex justify-between items-center"><span class="text-blue-700 font-bold">{{ selectedService()?.name }}</span><span class="text-blue-600 font-bold">{{ selectedService()?.price | currency }}</span></div>
                      <div class="text-blue-600">{{ getFullSelectedDateTime() }}</div>
                      <div class="text-blue-500 text-sm">{{ selectedService()?.durationMinutes }} minutos</div>
                    </div>
                  </div>

                  <form (ngSubmit)="confirmBooking()" class="space-y-6">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div><label class="block text-sm font-semibold text-gray-700 mb-2">Nombre completo *</label><input type="text" [(ngModel)]="bookingForm.NewClientName" name="name" placeholder="Ej. María González" required class="w-full p-4 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all"></div>
                      <div><label class="block text-sm font-semibold text-gray-700 mb-2">Teléfono *</label><input type="tel" [(ngModel)]="bookingForm.NewClientPhone" name="phone" placeholder="Ej. 555 123 4567" required class="w-full p-4 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all"></div>
                    </div>
                    <div>
                      <label class="block text-sm font-semibold text-gray-700 mb-2">Email</label><input type="email" [(ngModel)]="bookingForm.NewClientEmail" name="email" placeholder="tucorreo@ejemplo.com (opcional)" class="w-full p-4 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all">
                      <p class="text-gray-500 text-sm mt-2">Te enviaremos la confirmación por email</p>
                    </div>
                    <div><label class="block text-sm font-semibold text-gray-700 mb-2">Notas adicionales</label><textarea [(ngModel)]="bookingForm.Notes" name="notes" rows="3" placeholder="Algo específico que debamos saber..." class="w-full p-4 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all resize-none"></textarea></div>

                    <button type="submit" [disabled]="isSubmitting || !bookingForm.NewClientName || !bookingForm.NewClientPhone" class="w-full bg-gradient-to-r from-blue-600 to-purple-600 text-white font-semibold py-4 rounded-xl hover:shadow-xl transform hover:scale-[1.01] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none">
                      @if (isSubmitting) { <div class="flex items-center justify-center gap-2"><div class="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div> Confirmando reserva...</div> } @else { Confirmar Reserva }
                    </button>
                  </form>
                </div>
              </div>
            }

            <!-- STEP 4: Success -->
            @if (step() === 4) {
              <div class="p-12 text-center">
                <div class="max-w-md mx-auto">
                  <div class="w-24 h-24 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6 animate-bounce"><svg class="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg></div>
                  <h2 class="text-3xl font-bold text-gray-800 mb-3">¡Reserva Confirmada!</h2>
                  <p class="text-gray-600 mb-8">Te hemos enviado los detalles por email y SMS</p>
                  <div class="space-y-4">
                    <button (click)="reset()" class="w-full bg-blue-600 text-white py-3 rounded-xl font-semibold hover:bg-blue-700 transition-colors">Hacer otra reserva</button>
                    <p class="text-gray-500 text-sm">¿Tienes preguntas? Llámanos al <strong>{{ business()!.phone }}</strong></p>
                  </div>
                </div>
              </div>
            }
          </div>
        </div>
      }
    </div>
  `
})
export class PublicBookingComponent implements OnInit {
  private http = inject(HttpClient);
  private route = inject(ActivatedRoute);
  private apiUrl = 'https://localhost:7191/api/Public';

  loading = signal(true);
  business = signal<PublicBusiness | null>(null);
  step = signal(1);
  selectedService = signal<PublicService | null>(null);
  selectedDate = signal<string>('');
  selectedTimeSlot = signal<TimeSlot | null>(null);
  loadingSlots = signal(false);
  existingAppointments = signal<ExistingAppointment[]>([]);
  isSubmitting = false;

  bookingForm: BookingRequest = {
    ServiceId: 0, StartTime: '', NewClientName: '', NewClientPhone: '', NewClientEmail: '', Notes: ''
  };

  availableTimeSlots = computed(() => {
    if (!this.selectedDate()) return [];
    return this.generateTimeSlots();
  });

  ngOnInit() {
    this.route.paramMap.subscribe(params => {
      const slug = params.get('slug');
      if (slug) this.loadBusiness(slug);
    });
  }

  loadBusiness(slug: string) {
    this.loading.set(true);
    this.http.get<PublicBusiness>(`${this.apiUrl}/${slug}`).subscribe({
      next: (res) => { this.business.set(res); this.loading.set(false); },
      error: () => { this.business.set(null); this.loading.set(false); }
    });
  }

  selectService(srv: PublicService) {
    this.selectedService.set(srv);
    this.bookingForm.ServiceId = srv.id;
    this.step.set(2);
    this.selectedDate.set('');
    this.selectedTimeSlot.set(null);
    this.existingAppointments.set([]);
  }

  onDateChange(event: Event) {
    const input = event.target as HTMLInputElement;
    this.selectedDate.set(input.value);
    this.selectedTimeSlot.set(null);
    this.bookingForm.StartTime = '';
    
    if (this.selectedDate()) {
      this.loadingSlots.set(true);
      this.loadExistingAppointments().then(() => this.loadingSlots.set(false)).catch(() => this.loadingSlots.set(false));
    }
  }

  async loadExistingAppointments(): Promise<void> {
    if (!this.selectedDate() || !this.business()) return;
    try {
      const dateObj = new Date(this.selectedDate());
      const isoDate = dateObj.toISOString().split('T')[0];
      
      // Llamada REAL al backend (ahora que sabemos que existe el endpoint)
      const appointments = await this.http.get<any[]>(
        `${this.apiUrl}/appointments/${this.business()!.id}?date=${isoDate}`
      ).toPromise();
      
      const normalizedAppointments: ExistingAppointment[] = (appointments || []).map(appt => ({
        id: appt.id,
        startTime: appt.startTime,
        endTime: appt.endTime,
        serviceId: appt.serviceId,
        serviceDuration: appt.serviceDuration || 30
      }));
      
      this.existingAppointments.set(normalizedAppointments);
    } catch (error) {
      console.error(error);
      this.existingAppointments.set([]);
    }
  }

  selectTimeSlot(slot: TimeSlot) {
    if (!slot.available || slot.isBooked) return;
    this.selectedTimeSlot.set(slot);
    const dateTime = new Date(`${this.selectedDate()}T${slot.time}`);
    this.bookingForm.StartTime = dateTime.toISOString(); // Se envía UTC (ISO)
  }

  // --- HELPER PARA UTC QUE SOLUCIONA EL PROBLEMA DE ZONA ---
  private utcDate(dateStr: string): Date {
    if (!dateStr) return new Date();
    // Agregamos 'Z' si falta para que el navegador convierta UTC a Local
    if (dateStr && !dateStr.endsWith('Z')) {
        return new Date(dateStr + 'Z');
    }
    return new Date(dateStr);
  }

  private isSlotBooked(slotTime: string, slotDuration: number): boolean {
    if (!this.selectedDate()) return false;

    // Construir rango del Slot (En hora LOCAL)
    const slotStartLocal = new Date(`${this.selectedDate()}T${slotTime}`);
    const slotEndLocal = new Date(slotStartLocal.getTime() + slotDuration * 60000);

    return this.existingAppointments().some(appointment => {
      // Convertir la cita del backend (UTC) a hora LOCAL usando el helper
      const apptStartLocal = this.utcDate(appointment.startTime);
      const apptEndLocal = this.utcDate(appointment.endTime);

      // Comparar todo en hora LOCAL
      return (
        (slotStartLocal < apptEndLocal && slotEndLocal > apptStartLocal)
      );
    });
  }

  // Helper para crear fecha local a partir del string del input
  private createLocalDate(dateString: string): Date {
    if (!dateString) return new Date();
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(year, month - 1, day, 12, 0, 0);
  }

  getBackendDayOfWeek(): number {
    if (!this.selectedDate()) return 0;
    const localDate = this.createLocalDate(this.selectedDate());
    const jsDay = localDate.getDay();
    return jsDay === 0 ? 7 : jsDay;
  }

  generateTimeSlots(): TimeSlot[] {
    if (!this.selectedDate() || !this.selectedService()) return [];

    const backendDayOfWeek = this.getBackendDayOfWeek();
    const schedule = this.business()?.availability.find(d => d.dayOfWeek === backendDayOfWeek);

    if (!schedule || schedule.isClosed) return [];

    const slots: TimeSlot[] = [];
    const duration = this.selectedService()!.durationMinutes;
    const interval = 30; // Intervalo de slots

    const [startHour, startMinute] = schedule.startTime.split(':').map(Number);
    const [endHour, endMinute] = schedule.endTime.split(':').map(Number);

    const startTotalMinutes = startHour * 60 + startMinute;
    const endTotalMinutes = endHour * 60 + endMinute;

    for (let time = startTotalMinutes; time + duration <= endTotalMinutes; time += interval) {
      const hour = Math.floor(time / 60);
      const minute = time % 60;
      const timeString = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
      
      const displayHour = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
      const period = hour >= 12 ? 'PM' : 'AM';
      const displayTime = `${displayHour}:${minute.toString().padStart(2, '0')} ${period}`;

      // Validar que no sea pasado (comparando en local)
      const now = new Date();
      const slotDateTime = new Date(`${this.selectedDate()}T${timeString}`);
      const isAvailable = slotDateTime > now;
      
      // Validar ocupación
      const isBooked = isAvailable ? this.isSlotBooked(timeString, duration) : false;

      slots.push({
        time: timeString,
        displayTime,
        available: isAvailable && !isBooked,
        isBooked: isAvailable ? isBooked : false
      });
    }
    return slots;
  }

  goToStep3() { if (this.selectedTimeSlot()) this.step.set(3); }

  confirmBooking() {
    if (!this.bookingForm.NewClientName || !this.bookingForm.NewClientPhone) return;
    this.isSubmitting = true;
    this.http.post(`${this.apiUrl}/appointment`, this.bookingForm).subscribe({
      next: () => { this.isSubmitting = false; this.step.set(4); },
      error: (e) => { this.isSubmitting = false; alert('Error: ' + (e.error?.message || 'Intenta de nuevo')); }
    });
  }

  reset() {
    this.step.set(1); this.selectedService.set(null); this.selectedDate.set(''); this.selectedTimeSlot.set(null);
    this.existingAppointments.set([]);
    this.bookingForm = { ServiceId: 0, StartTime: '', NewClientName: '', NewClientPhone: '', NewClientEmail: '', Notes: '' };
  }

  // UI Helpers
  getStepClass(stepNumber: number): string {
    if (stepNumber < this.step()) return 'bg-blue-600 text-white shadow-lg';
    else if (stepNumber === this.step()) return 'bg-blue-100 text-blue-600 border-2 border-blue-500 shadow-md';
    else return 'bg-gray-100 text-gray-400';
  }
  getConnectorClass(stepNumber: number): string { return stepNumber < this.step() ? 'bg-blue-600' : 'bg-gray-200'; }
  getTimeSlotClass(slot: TimeSlot): string {
    const isSelected = this.selectedTimeSlot()?.time === slot.time;
    if (slot.isBooked) return 'bg-red-100 text-red-400 border-red-300 cursor-not-allowed opacity-50';
    else if (!slot.available) return 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed opacity-50';
    else if (isSelected) return 'bg-blue-600 text-white border-blue-600 shadow-lg scale-105';
    else return 'bg-white text-gray-700 border-gray-300 hover:border-blue-500 hover:bg-blue-50 hover:text-blue-700 cursor-pointer';
  }
  getAvailableSlotsCount(): number { return this.availableTimeSlots().filter(slot => slot.available && !slot.isBooked).length; }
  getTodayDate(): string { return new Date().toISOString().split('T')[0]; }
  
  getSelectedDateDisplay(): string {
    if (!this.selectedDate()) return '';
    const localDate = this.createLocalDate(this.selectedDate());
    return localDate.toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  }
  
  getFullSelectedDateTime(): string {
    if (!this.selectedTimeSlot()) return '';
    const localDate = this.createLocalDate(this.selectedDate());
    const [hours, minutes] = this.selectedTimeSlot()!.time.split(':').map(Number);
    localDate.setHours(hours, minutes);
    return localDate.toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
  }
  
  getLocalDayName(): string {
    if (!this.selectedDate()) return '';
    const localDate = this.createLocalDate(this.selectedDate());
    return localDate.toLocaleDateString('es-ES', { weekday: 'long' });
  }

  getBusinessHoursForSelectedDate(): string {
    if (!this.selectedDate()) return '';
    const localDate = this.createLocalDate(this.selectedDate());
    const backendDayOfWeek = localDate.getDay() === 0 ? 7 : localDate.getDay();
    const schedule = this.business()?.availability.find(d => d.dayOfWeek === backendDayOfWeek);
    if (!schedule || schedule.isClosed) return 'Cerrado';
    return `${schedule.startTime} - ${schedule.endTime}`;
  }
}