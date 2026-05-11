import type { HealthTip } from '../types'

export const healthTips: HealthTip[] = [
  { id: 'pcos-1', condition: 'pcod_pcos', title: 'Keep Movement Consistent', body: 'A 20-30 minute walk can support insulin balance and cycle health.', category: 'exercise' },
  { id: 'pcos-2', condition: 'pcod_pcos', title: 'Build Plate Around Protein', body: 'Protein-rich meals may help control cravings and energy dips.', category: 'diet' },
  { id: 'pcos-3', condition: 'pcod_pcos', title: 'Sleep Rhythm Matters', body: 'Regular sleep and wake times can support hormone regulation.', category: 'sleep' },

  { id: 'diabetes-1', condition: 'diabetes', title: 'Hydrate Through The Day', body: 'Steady hydration supports glucose and overall energy management.', category: 'hydration' },
  { id: 'diabetes-2', condition: 'diabetes', title: 'Walk After Meals', body: 'A short walk after meals may support healthy post-meal sugar response.', category: 'exercise' },
  { id: 'diabetes-3', condition: 'diabetes', title: 'Do Not Skip Meals', body: 'Consistent mealtimes can make medicine and sugar patterns more predictable.', category: 'diet' },

  { id: 'bp-1', condition: 'blood_pressure', title: 'Low-Salt Swaps Help', body: 'Reducing extra salt can support blood pressure control over time.', category: 'diet' },
  { id: 'bp-2', condition: 'blood_pressure', title: 'Take A Breathing Break', body: 'Two minutes of slow breathing can ease stress load during the day.', category: 'general' },
  { id: 'bp-3', condition: 'blood_pressure', title: 'Track BP Regularly', body: 'Measure at a consistent time so trends are easier to discuss with your doctor.', category: 'checkup' },

  { id: 'thyroid-1', condition: 'thyroid', title: 'Mind Medicine Timing', body: 'Take thyroid medicine exactly as prescribed, often on an empty stomach.', category: 'medicine' },
  { id: 'thyroid-2', condition: 'thyroid', title: 'Be Consistent Daily', body: 'Taking thyroid medicine at the same time each day improves routine reliability.', category: 'medicine' },
  { id: 'thyroid-3', condition: 'thyroid', title: 'Plan Follow-Up Testing', body: 'Keep lab test follow-ups on schedule and review symptoms with your doctor.', category: 'checkup' },

  { id: 'fever-1', condition: 'fever', title: 'Rest And Fluids First', body: 'Hydration and adequate rest support recovery during fever days.', category: 'hydration' },
  { id: 'fever-2', condition: 'fever', title: 'Watch Temperature Pattern', body: 'Log fever timing and trends to share clearly during consultations.', category: 'checkup' },

  { id: 'cold-1', condition: 'cold_cough', title: 'Warm Fluids Can Help', body: 'Warm fluids may ease throat irritation and support hydration.', category: 'hydration' },
  { id: 'cold-2', condition: 'cold_cough', title: 'Sleep Supports Recovery', body: 'Extra sleep helps your body recover from viral fatigue.', category: 'sleep' },

  { id: 'general-1', condition: 'general', title: 'Hydrate Early', body: 'Start the day with water and keep hydration consistent.', category: 'hydration' },
  { id: 'general-2', condition: 'general', title: 'Short Daily Walk', body: 'Even 20 minutes of walking supports mood and recovery.', category: 'exercise' },
  { id: 'general-3', condition: 'general', title: 'Protect Sleep Window', body: 'A consistent sleep routine supports medicine adherence and energy.', category: 'sleep' },
]

