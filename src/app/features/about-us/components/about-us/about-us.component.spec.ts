import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AboutUsComponent } from './about-us.component';
import { OurTeamsService } from '../../services/our-teams.service';
import { TeamMember } from '../../models/team-member.model';

const MOCK_MEMBERS: TeamMember[] = [
  { id: 5, rowNo: 1, name: 'Ahmed Ragab', title: 'developer', photoURL: null },
  { id: 6, rowNo: 2, name: 'hussien ', title: 'developer ', photoURL: null },
  { id: 7, rowNo: 3, name: 'Mohamed Lotfi', title: 'Developer', photoURL: '/Team/lotfi.jpg' },
  { id: 8, rowNo: 4, name: 'Ahmed Gamal', title: 'developer', photoURL: null },
  { id: 9, rowNo: 5, name: 'Sara Ali', title: 'UI/UX', photoURL: null },
];

describe('AboutUsComponent', () => {
  const mockTeamsService = {
    getTeamMembers: () => of(MOCK_MEMBERS),
    photoUrl: (path: string | null | undefined) =>
      path ? `http://192.168.1.150:560${path}` : null,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AboutUsComponent],
      providers: [{ provide: OurTeamsService, useValue: mockTeamsService }],
    }).compileComponents();
  });

  it('loads team members sorted by rowNo and chunks into slides', () => {
    const fixture = TestBed.createComponent(AboutUsComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.teamMembers().length).toBe(5);
    expect(component.teamMembers()[0].name).toBe('Ahmed Ragab');
    expect(component.totalSlides()).toBe(2);
    expect(component.hasMultipleSlides()).toBe(true);
  });

  it('advances and wraps slides via nextSlide, prevSlide, and goToSlide', () => {
    const fixture = TestBed.createComponent(AboutUsComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.currentSlide()).toBe(0);
    component.nextSlide();
    expect(component.currentSlide()).toBe(1);
    expect(component.trackTransform()).toBe('translate3d(-100%, 0, 0)');

    component.nextSlide();
    expect(component.currentSlide()).toBe(0);

    component.prevSlide();
    expect(component.currentSlide()).toBe(1);

    component.goToSlide(0);
    expect(component.currentSlide()).toBe(0);
  });

  it('falls back to initials when photoURL is null or errors', () => {
    const fixture = TestBed.createComponent(AboutUsComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.resolvePhoto(MOCK_MEMBERS[0])).toBeNull();
    expect(component.resolvePhoto(MOCK_MEMBERS[2])).toBe('http://192.168.1.150:560/Team/lotfi.jpg');

    component.onPhotoError(7);
    expect(component.resolvePhoto(MOCK_MEMBERS[2])).toBeNull();
    expect(component.getInitials('Ahmed Ragab')).toBe('AR');
  });
});
