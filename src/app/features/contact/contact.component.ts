import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators, AbstractControl } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { finalize } from 'rxjs/operators';

import { WorkingHoursService, groupWorkingHours } from './services/working-hours.service';
import { WorkingHourGroup } from './models/working-hour.model';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './contact.component.html',
  styleUrl: './contact.component.scss',
})
export class ContactComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly http = inject(HttpClient);
  private readonly workingHoursService = inject(WorkingHoursService);

  // ── Language (ar is default for this project) ──────────────────────────────
  readonly isAr = true; // flip when i18n is wired

  // ── Contact phone numbers ──────────────────────────────────────────────────
  readonly phones = [
    '01063917687',
    '01080036398',
    '01080036399',
    '01095693139',
  ];

  // ── Working hours state ────────────────────────────────────────────────────
  hoursLoading = signal(true);
  hoursError   = signal(false);
  hoursGroups  = signal<WorkingHourGroup[]>([]);

  // ── Contact form ───────────────────────────────────────────────────────────
  form = this.fb.group({
    name:    ['', [Validators.required, Validators.minLength(2)]],
    phone:   ['', [Validators.required, Validators.pattern(/^01[0-9]{9}$/)]],
    email:   ['', [Validators.required, Validators.email]],
    message: ['', [Validators.required, Validators.minLength(10)]],
  });

  submitting   = signal(false);
  submitted    = signal(false);
  submitError  = signal(false);
  submitErrMsg = signal('');

  // ── Helpers ────────────────────────────────────────────────────────────────
  get f(): Record<string, AbstractControl> {
    return this.form.controls as Record<string, AbstractControl>;
  }

  fieldInvalid(name: string): boolean {
    const ctrl = this.form.get(name);
    return !!(ctrl && ctrl.invalid && (ctrl.dirty || ctrl.touched));
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────
  ngOnInit(): void {
    this.loadHours();
  }

  loadHours(): void {
    this.hoursLoading.set(true);
    this.hoursError.set(false);

    this.workingHoursService.getWorkingHours().subscribe({
      next: (items) => {
        this.hoursGroups.set(groupWorkingHours(items, this.isAr));
        this.hoursLoading.set(false);
      },
      error: () => {
        this.hoursError.set(true);
        this.hoursLoading.set(false);
      },
    });
  }

  // ── Form submit ────────────────────────────────────────────────────────────
  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.submitting()) return;

    this.submitting.set(true);
    this.submitted.set(false);
    this.submitError.set(false);

    const payload = this.form.value;

    this.http
      .post(`${environment.apiBase}/api/Contact`, payload)
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => {
          this.submitted.set(true);
          this.form.reset();
        },
        error: (err) => {
          this.submitError.set(true);
          this.submitErrMsg.set(err?.error?.message ?? 'حدث خطأ أثناء الإرسال، حاول مرة أخرى.');
        },
      });
  }
}
