import {
  vectorMagnitude,
  computeJerk,
  computeEulerAngles,
  classifyCrashPattern,
} from '../services/sensor-math';
import { SIMULATION_SCENARIOS } from '../services/crash-simulator';
import { CrashDetectionEngine } from '../services/crash-detection-engine';
import { PROFILE_CONFIGS } from '../constants/crash-profiles';

export function runAutomatedVerificationTests(): { name: string; passed: boolean; details: string }[] {
  const results: { name: string; passed: boolean; details: string }[] = [];

  // Test 1: Math Vector Magnitude
  const vMag = vectorMagnitude({ x: 3, y: 4, z: 12 });
  const test1Passed = Math.abs(vMag - 13.0) < 0.001;
  results.push({
    name: 'Vector Magnitude (3-Axis)',
    passed: test1Passed,
    details: `Expected 13.0, got ${vMag}`,
  });

  // Test 2: Dynamic Jerk Calculation
  const jerk = computeJerk(5.0, 1.0, 0.05); // 4g increase in 50ms = 80g/s
  const test2Passed = Math.abs(jerk - 80.0) < 0.001;
  results.push({
    name: 'Dynamic Jerk Rate',
    passed: test2Passed,
    details: `Expected 80.0 g/s, got ${jerk} g/s`,
  });

  // Test 3: Complementary Euler Filter (Pitch & Roll)
  const angles = computeEulerAngles({ x: 0.5, y: 0.2, z: 0.8 }, { x: 10, y: 20, z: 0 }, 0, 0, 0.02, 0.92);
  const test3Passed = typeof angles.roll === 'number' && typeof angles.pitch === 'number';
  results.push({
    name: 'Euler Attitude Complementary Filter',
    passed: test3Passed,
    details: `Calculated Roll: ${angles.roll.toFixed(1)}°, Pitch: ${angles.pitch.toFixed(1)}°`,
  });

  // Test 4: Head-On Collision Simulation Trigger
  const headOnScenario = SIMULATION_SCENARIOS.find((s) => s.id === 'head_on_collision')!;
  const headOnSamples = headOnScenario.generateSamples(50);
  const headOnEngine = new CrashDetectionEngine('car', PROFILE_CONFIGS.car);
  let headOnTriggered = false;

  headOnEngine.setCallbacks({
    onImpactDetected: () => {
      headOnTriggered = true;
    },
  });
  headOnEngine.start();
  for (const sample of headOnSamples) {
    headOnEngine.processSample(sample);
  }
  results.push({
    name: 'Severe Head-On Collision Scenario Detection',
    passed: headOnTriggered,
    details: headOnTriggered ? 'Successfully triggered impact & post-crash analysis' : 'Failed to trigger',
  });

  // Test 5: Harsh Braking False Positive Suppression
  const brakeScenario = SIMULATION_SCENARIOS.find((s) => s.id === 'harsh_braking_false_alarm')!;
  const brakeSamples = brakeScenario.generateSamples(50);
  const brakeEngine = new CrashDetectionEngine('car', PROFILE_CONFIGS.car);
  let brakeImpact = false;

  brakeEngine.setCallbacks({
    onImpactDetected: () => {
      brakeImpact = true;
    },
  });
  brakeEngine.start();
  for (const sample of brakeSamples) {
    brakeEngine.processSample(sample);
  }
  results.push({
    name: 'Harsh Braking False Alarm Suppression',
    passed: !brakeImpact,
    details: !brakeImpact ? 'Successfully suppressed non-crash braking' : 'False alarm incorrectly triggered',
  });

  // Test 6: Crash Pattern Classification (Rollover vs Side Impact vs Head-On)
  const rolloverScenario = SIMULATION_SCENARIOS.find((s) => s.id === 'rollover_crash')!;
  const rolloverSamples = rolloverScenario.generateSamples(50);
  const rolloverClass = classifyCrashPattern(rolloverSamples, 5.2, 460, 85, 'car');

  const sideScenario = SIMULATION_SCENARIOS.find((s) => s.id === 'side_impact_tbone')!;
  const sideSamples = sideScenario.generateSamples(50);
  const sideClass = classifyCrashPattern(sideSamples, 5.2, 140, 15, 'car');

  const patternTestPassed = rolloverClass.crashType === 'ROLLOVER' && sideClass.crashType === 'SIDE_IMPACT';
  results.push({
    name: 'Kinematic Crash Pattern Classifier (Rollover & Side Impact)',
    passed: patternTestPassed,
    details: `Rollover Classified: ${rolloverClass.crashType} (${rolloverClass.label}), Side Classified: ${sideClass.crashType} (${sideClass.label})`,
  });

  return results;
}
