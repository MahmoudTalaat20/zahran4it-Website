import { computed, Component, inject, signal, OnInit } from '@angular/core';
import {DomSanitizer} from '@angular/platform-browser';
import { HomeContentService } from '../../../../features/home/services/home-content.service';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators, AbstractControl } from '@angular/forms';
import { ContactService } from '../../services/contact.service';
import { finalize } from 'rxjs/operators';

import { WorkingHoursService, groupWorkingHours } from '../../services/working-hours.service';
import { WorkingHourGroup } from '../../models/working-hour.model';

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './contact.component.html',
  styleUrl: './contact.component.scss',
})
export class ContactComponent implements OnInit {
  readonly content = inject(HomeContentService);
  private readonly fb = inject(FormBuilder);
  private readonly contact = inject(ContactService);
  private readonly workingHoursService = inject(WorkingHoursService);

  // ── Language (ar is default for this project) ──────────────────────────────
  readonly isAr = true; // flip when i18n is wired

  // ── Contact phone numbers ──────────────────────────────────────────────────
  private readonly sanitizer=inject(DomSanitizer);
  readonly mapUrl=computed(()=>this.sanitizer.bypassSecurityTrustResourceUrl(
    'https://www.google.com/maps?output=embed&q='+encodeURIComponent(this.content.address())
  ));

  // ── Working hours state ────────────────────────────────────────────────────
  hoursLoading = signal(true);
  hoursError   = signal(false);
  hoursGroups  = signal<WorkingHourGroup[]>([]);

  // ── Contact form ───────────────────────────────────────────────────────────
  form = this.fb.nonNullable.group({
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
    if (this.submitting()) return;
    this.submitted.set(false);
    this.submitError.set(false);
    for (const control of Object.values(this.form.controls)) {
      control.setValue(control.value.trim());
    }
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    this.submitting.set(true);
    this.contact.send(this.form.getRawValue())
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => {
          this.submitted.set(true);
          this.form.reset();
        },
        error: (err) => {
          this.submitError.set(true);
          const uncertain = err?.name === 'TimeoutError' || err?.status === 0 || err?.status >= 500;
          const message = err?.error?.message;
          this.submitErrMsg.set(uncertain
            ? 'تعذّر تأكيد وصول الرسالة. احتفظنا بالنص، تحقّق قبل إعادة الإرسال.'
            : typeof message === 'string' && message.trim() ? message : 'تعذّر إرسال الرسالة. راجع البيانات.');
        },
      });
  }
}
