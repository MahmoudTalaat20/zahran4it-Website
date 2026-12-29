import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ProgramService } from '../../../programs/services/program.service';
import { Program } from '../../../programs/models/program.model';
import { timeout } from 'rxjs';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DemoRequestService } from '../../services/demo-request.service';

@Component({
  selector: 'app-demo-request',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './demo-request.component.html',
  styleUrl: './demo-request.component.css',
})
export class DemoRequestComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private programService = inject(ProgramService);
  programs = signal<Program[]>([]);
  loadingPrograms = signal(false);

  loadPrograms(): void {
    if (this.loadingPrograms()) return;
    this.loadingPrograms.set(true);
    this.programService.getPrograms().pipe(timeout(15000)).subscribe({
      next: rows => {
        const options = rows.filter(p => Number.isSafeInteger(p.id) && (p.id) > 0);
        this.programs.set(options);
        const id = Number(this.route.snapshot.queryParamMap.get('programId'));
        if (options.some(p => (p.id) === id)) this.demoForm.controls.programId.setValue(id);
        this.loadingPrograms.set(false);
      },
      error: () => this.loadingPrograms.set(false),
    });
  }

  private fb = inject(FormBuilder);
  private demoRequestService = inject(DemoRequestService);

  isArabic = signal<boolean>(true);
  isSubmitting = signal<boolean>(false);
  isSuccess = signal<boolean>(false);
  errorMessage = signal<string | null>(null);

  readonly activitySuggestions: string[] = [
    'supermarket',
    'restaurant',
    'cafe',
    'pharmacy',
    'clothing',
    'retail',
    'wholesale',
    'warehouse',
    'clinic',
    'other',
  ];

  demoForm = this.fb.nonNullable.group({
    programId: [0, [Validators.min(1)]],
    name: ['', [Validators.required]],
    email: ['', [Validators.required, Validators.email]],
    phone: [
      '',
      [Validators.required, Validators.pattern(/^[+]?[0-9\s\-()]{8,20}$/)],
    ],
    activityType: ['', [Validators.required]],
    companyName: ['', [Validators.required]],
  });

  ngOnInit(): void {
    this.loadPrograms();
    if (typeof document !== 'undefined') {
      const lang = document.documentElement.lang?.toLowerCase();
      this.isArabic.set(!lang || !lang.startsWith('en'));
    }
  }

  onSubmit(): void {
    if (!this.programs().some(p => (p.id) === this.demoForm.controls.programId.value) || this.demoForm.invalid || this.isSubmitting()) {
      this.demoForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    const payload = this.demoForm.getRawValue();

    this.demoRequestService.submitDemoRequest(payload).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.isSuccess.set(true);
      },
      error: (err: Error) => {
        this.isSubmitting.set(false);
        this.errorMessage.set(
          err.message ||
            (this.isArabic()
              ? 'تعذر إرسال طلب النسخة التجريبية، يرجى المحاولة مرة أخرى.'
              : 'Unable to submit your demo request. Please try again.')
        );
      },
    });
  }

  submitAnother(): void {
    this.demoForm.reset();
    this.isSuccess.set(false);
    this.errorMessage.set(null);
  }
}
