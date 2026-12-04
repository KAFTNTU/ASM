/**
 * Open, public-datasheet JEDEC / IEEE / standard semiconductor & digital IC
 * component model catalog for the educational circuit simulator.
 *
 * Units follow strict SI conventions unless explicitly suffixed:
 * - Voltage: V
 * - Current: A
 * - Resistance / Impedance: Ohm
 * - Power: W
 * - Frequency / Gain-Bandwidth Product (gbwHz, transitionFreqHz): Hz
 * - Slew Rate (slewRate): V/s (e.g., 0.5e6 = 0.5 V/us, 13e6 = 13 V/us)
 * - Transconductance (transconductance): S (A/V)
 * - Time (reverseRecoveryNs, responseTimeNs, propagationDelayNs): ns
 * - Wavelength (wavelengthNm): nm
 */

export interface CatalogDeviceModel {
  id: string;
  title: string;
  manufacturer?: string;
  package?: string;
  description?: string;
  parameters: Record<string, string | number | boolean>;
}

export interface DigitalIcCatalogEntry {
  id: string;
  partNumber: string;
  family: "74HC" | "74LS" | "CD4000";
  baseKind: string;
  title: string;
  package: string;
  description: string;
  props: Record<string, string | number | boolean>;
}

export interface CatalogSearchResult {
  kind: string;
  id: string;
  title: string;
  family: string;
  package?: string;
  description?: string;
  props: Record<string, string | number | boolean>;
}

export interface CatalogStats {
  analogModelCount: number;
  digitalIcCount: number;
  families: number;
}

// ============================================================================
// 1. SILICON SIGNAL & RECTIFIER DIODES (A_DIODE) — 22 parts
// ============================================================================

export const CATALOG_DIODE_MODELS: CatalogDeviceModel[] = [
  {
    id: "GENERIC_DIODE",
    title: "Generic Silicon Diode",
    manufacturer: "Standard",
    package: "GENERIC",
    description: "Універсальна навчальна модель кремнієвого діода (100 В, 1 А)",
    parameters: { forwardVoltage: 0.7, onResistance: 1.0, offResistance: 1e9, idealityFactor: 1.8, referenceCurrent: 0.01, maxVoltage: 100, maxCurrent: 1.0, reverseRecoveryNs: 500, package: "GENERIC" },
  },
  {
    id: "1N4148",
    title: "1N4148",
    manufacturer: "JEDEC / Vishay / onsemi",
    package: "DO-35",
    description: "Швидкодіючий імпульсний сигнальний діод (100 В, 200 мА, trr = 4 нс)",
    parameters: { forwardVoltage: 0.72, onResistance: 1.8, offResistance: 1e9, idealityFactor: 1.75, referenceCurrent: 0.01, maxVoltage: 100, maxCurrent: 0.2, reverseRecoveryNs: 4, package: "DO-35" },
  },
  {
    id: "1N914",
    title: "1N914",
    manufacturer: "JEDEC / onsemi",
    package: "DO-35",
    description: "Класичний швидкодіючий кремнієвий діод (100 В, 200 мА, trr = 4 нс)",
    parameters: { forwardVoltage: 0.72, onResistance: 2.0, offResistance: 1e9, idealityFactor: 1.78, referenceCurrent: 0.01, maxVoltage: 100, maxCurrent: 0.2, reverseRecoveryNs: 4, package: "DO-35" },
  },
  {
    id: "1N4148W",
    title: "1N4148W",
    manufacturer: "Diodes Inc. / Vishay",
    package: "SOD-123",
    description: "SMD-аналог швидкодіючого діода 1N4148 (100 В, 150 мА, trr = 4 нс)",
    parameters: { forwardVoltage: 0.72, onResistance: 2.0, offResistance: 1e9, idealityFactor: 1.75, referenceCurrent: 0.01, maxVoltage: 100, maxCurrent: 0.15, reverseRecoveryNs: 4, package: "SOD-123" },
  },
  {
    id: "1N4001",
    title: "1N4001",
    manufacturer: "JEDEC / onsemi / Vishay",
    package: "DO-41",
    description: "Випрямний діод загального призначення (50 В, 1 А)",
    parameters: { forwardVoltage: 0.72, onResistance: 0.18, offResistance: 1e9, idealityFactor: 1.85, referenceCurrent: 0.1, maxVoltage: 50, maxCurrent: 1.0, reverseRecoveryNs: 2000, package: "DO-41" },
  },
  {
    id: "1N4002",
    title: "1N4002",
    manufacturer: "JEDEC / onsemi / Vishay",
    package: "DO-41",
    description: "Випрямний діод загального призначення (100 В, 1 А)",
    parameters: { forwardVoltage: 0.72, onResistance: 0.18, offResistance: 1e9, idealityFactor: 1.85, referenceCurrent: 0.1, maxVoltage: 100, maxCurrent: 1.0, reverseRecoveryNs: 2000, package: "DO-41" },
  },
  {
    id: "1N4004",
    title: "1N4004",
    manufacturer: "JEDEC / onsemi / Vishay",
    package: "DO-41",
    description: "Мережевий випрямний діод (400 В, 1 А)",
    parameters: { forwardVoltage: 0.73, onResistance: 0.18, offResistance: 1e9, idealityFactor: 1.85, referenceCurrent: 0.1, maxVoltage: 400, maxCurrent: 1.0, reverseRecoveryNs: 2000, package: "DO-41" },
  },
  {
    id: "1N4007",
    title: "1N4007",
    manufacturer: "JEDEC / onsemi / Vishay",
    package: "DO-41",
    description: "Високовольтний випрямний діод (1000 В, 1 А)",
    parameters: { forwardVoltage: 0.75, onResistance: 0.2, offResistance: 1e9, idealityFactor: 1.88, referenceCurrent: 0.1, maxVoltage: 1000, maxCurrent: 1.0, reverseRecoveryNs: 2000, package: "DO-41" },
  },
  {
    id: "1N5404",
    title: "1N5404",
    manufacturer: "JEDEC / onsemi / Vishay",
    package: "DO-201AD",
    description: "Силовий випрямний діод 3 А (400 В, 3 А)",
    parameters: { forwardVoltage: 0.74, onResistance: 0.08, offResistance: 1e9, idealityFactor: 1.85, referenceCurrent: 0.3, maxVoltage: 400, maxCurrent: 3.0, reverseRecoveryNs: 2500, package: "DO-201AD" },
  },
  {
    id: "1N5408",
    title: "1N5408",
    manufacturer: "JEDEC / onsemi / Vishay",
    package: "DO-201AD",
    description: "Високовольтний силовий випрямний діод (1000 В, 3 А)",
    parameters: { forwardVoltage: 0.76, onResistance: 0.085, offResistance: 1e9, idealityFactor: 1.9, referenceCurrent: 0.3, maxVoltage: 1000, maxCurrent: 3.0, reverseRecoveryNs: 2500, package: "DO-201AD" },
  },
  {
    id: "UF4004",
    title: "UF4004",
    manufacturer: "Vishay / onsemi",
    package: "DO-41",
    description: "Надшвидкий випрямний діод для імпульсних БЖ (400 В, 1 А, trr = 50 нс)",
    parameters: { forwardVoltage: 0.82, onResistance: 0.22, offResistance: 1e9, idealityFactor: 1.85, referenceCurrent: 0.1, maxVoltage: 400, maxCurrent: 1.0, reverseRecoveryNs: 50, package: "DO-41" },
  },
  {
    id: "UF4007",
    title: "UF4007",
    manufacturer: "Vishay / onsemi",
    package: "DO-41",
    description: "Високовольтний надшвидкий діод (1000 В, 1 А, trr = 75 нс)",
    parameters: { forwardVoltage: 0.98, onResistance: 0.32, offResistance: 1e9, idealityFactor: 1.95, referenceCurrent: 0.1, maxVoltage: 1000, maxCurrent: 1.0, reverseRecoveryNs: 75, package: "DO-41" },
  },
  {
    id: "FR107",
    title: "FR107",
    manufacturer: "Diotec / Diodes Inc.",
    package: "DO-41",
    description: "Швидкий випрямний діод (1000 В, 1 А, trr = 500 нс)",
    parameters: { forwardVoltage: 0.88, onResistance: 0.25, offResistance: 1e9, idealityFactor: 1.9, referenceCurrent: 0.1, maxVoltage: 1000, maxCurrent: 1.0, reverseRecoveryNs: 500, package: "DO-41" },
  },
  {
    id: "HER108",
    title: "HER108",
    manufacturer: "Diodes Inc. / Taiwan Semi",
    package: "DO-41",
    description: "Високоефективний надшвидкий діод (1000 В, 1 А, trr = 75 нс)",
    parameters: { forwardVoltage: 0.96, onResistance: 0.3, offResistance: 1e9, idealityFactor: 1.95, referenceCurrent: 0.1, maxVoltage: 1000, maxCurrent: 1.0, reverseRecoveryNs: 75, package: "DO-41" },
  },
  {
    id: "BAV99",
    title: "BAV99",
    manufacturer: "Nexperia / Infineon",
    package: "SOT-23",
    description: "Швидкодіючий SMD-діод (секція подвійної збірки, 70 В, 215 мА, trr = 6 нс)",
    parameters: { forwardVoltage: 0.72, onResistance: 1.6, offResistance: 1e9, idealityFactor: 1.75, referenceCurrent: 0.01, maxVoltage: 70, maxCurrent: 0.215, reverseRecoveryNs: 6, package: "SOT-23" },
  },
  {
    id: "BAS16",
    title: "BAS16",
    manufacturer: "Nexperia / onsemi",
    package: "SOT-23",
    description: "Швидкодіючий SMD-діод загального призначення (75 В, 200 мА, trr = 4 нс)",
    parameters: { forwardVoltage: 0.72, onResistance: 1.8, offResistance: 1e9, idealityFactor: 1.75, referenceCurrent: 0.01, maxVoltage: 75, maxCurrent: 0.2, reverseRecoveryNs: 4, package: "SOT-23" },
  },
  {
    id: "BAV21",
    title: "BAV21",
    manufacturer: "Vishay / onsemi",
    package: "DO-35",
    description: "Високовольтний малосигнальний діод (250 В, 200 мА, trr = 50 нс)",
    parameters: { forwardVoltage: 0.76, onResistance: 2.2, offResistance: 1e9, idealityFactor: 1.8, referenceCurrent: 0.01, maxVoltage: 250, maxCurrent: 0.2, reverseRecoveryNs: 50, package: "DO-35" },
  },
  {
    id: "BYV26E",
    title: "BYV26E",
    manufacturer: "Vishay",
    package: "SOD-57",
    description: "Надшвидкий лавинний діод для перетворювачів (1000 В, 1 А, trr = 75 нс)",
    parameters: { forwardVoltage: 0.95, onResistance: 0.35, offResistance: 1e9, idealityFactor: 1.9, referenceCurrent: 0.1, maxVoltage: 1000, maxCurrent: 1.0, reverseRecoveryNs: 75, package: "SOD-57" },
  },
  {
    id: "MUR120",
    title: "MUR120",
    manufacturer: "onsemi",
    package: "DO-41",
    description: "Надшвидкий силовий діод Ultrafast (200 В, 1 А, trr = 25 нс)",
    parameters: { forwardVoltage: 0.71, onResistance: 0.14, offResistance: 1e9, idealityFactor: 1.7, referenceCurrent: 0.1, maxVoltage: 200, maxCurrent: 1.0, reverseRecoveryNs: 25, package: "DO-41" },
  },
  {
    id: "MUR460",
    title: "MUR460",
    manufacturer: "onsemi",
    package: "DO-201AD",
    description: "Надшвидкий 4-амперний діод для ІБЖ і PFC (600 В, 4 А, trr = 50 нс)",
    parameters: { forwardVoltage: 0.86, onResistance: 0.09, offResistance: 1e9, idealityFactor: 1.8, referenceCurrent: 0.5, maxVoltage: 600, maxCurrent: 4.0, reverseRecoveryNs: 50, package: "DO-201AD" },
  },
  {
    id: "1N4937",
    title: "1N4937",
    manufacturer: "JEDEC / onsemi",
    package: "DO-41",
    description: "Швидкий випрямний діод (600 В, 1 А, trr = 200 нс)",
    parameters: { forwardVoltage: 0.84, onResistance: 0.22, offResistance: 1e9, idealityFactor: 1.85, referenceCurrent: 0.1, maxVoltage: 600, maxCurrent: 1.0, reverseRecoveryNs: 200, package: "DO-41" },
  },
  {
    id: "BAW62",
    title: "BAW62",
    manufacturer: "Vishay / Nexperia",
    package: "DO-35",
    description: "Швидкий універсальний сигнальний діод (75 В, 200 мА, trr = 4 нс)",
    parameters: { forwardVoltage: 0.72, onResistance: 1.8, offResistance: 1e9, idealityFactor: 1.75, referenceCurrent: 0.01, maxVoltage: 75, maxCurrent: 0.2, reverseRecoveryNs: 4, package: "DO-35" },
  },
];

// ============================================================================
// 2. SCHOTTKY BARRIER DIODES (A_SCHOTTKY_DIODE) — 16 parts
// ============================================================================

export const CATALOG_SCHOTTKY_MODELS: CatalogDeviceModel[] = [
  {
    id: "GENERIC_SCHOTTKY",
    title: "Generic Schottky",
    manufacturer: "Standard",
    package: "GENERIC",
    description: "Навчальна модель діода Шотткі з малим прямим падінням (40 В, 1 А)",
    parameters: { forwardVoltage: 0.3, onResistance: 0.5, offResistance: 5e7, idealityFactor: 1.15, referenceCurrent: 0.01, maxVoltage: 40, maxCurrent: 1.0, package: "GENERIC" },
  },
  {
    id: "1N5817",
    title: "1N5817",
    manufacturer: "JEDEC / onsemi / Vishay",
    package: "DO-41",
    description: "Аксіальний діод Шотткі з дуже низьким Vf (20 В, 1 А, Vf ≈ 0.32 В)",
    parameters: { forwardVoltage: 0.32, onResistance: 0.12, offResistance: 2e7, idealityFactor: 1.12, referenceCurrent: 0.1, maxVoltage: 20, maxCurrent: 1.0, package: "DO-41" },
  },
  {
    id: "1N5818",
    title: "1N5818",
    manufacturer: "JEDEC / onsemi / Vishay",
    package: "DO-41",
    description: "Аксіальний діод Шотткі для DC-DC перетворювачів (30 В, 1 А)",
    parameters: { forwardVoltage: 0.36, onResistance: 0.14, offResistance: 3e7, idealityFactor: 1.14, referenceCurrent: 0.1, maxVoltage: 30, maxCurrent: 1.0, package: "DO-41" },
  },
  {
    id: "1N5819",
    title: "1N5819",
    manufacturer: "JEDEC / onsemi / Vishay",
    package: "DO-41",
    description: "Популярний діод Шотткі загального призначення (40 В, 1 А)",
    parameters: { forwardVoltage: 0.38, onResistance: 0.16, offResistance: 4e7, idealityFactor: 1.15, referenceCurrent: 0.1, maxVoltage: 40, maxCurrent: 1.0, package: "DO-41" },
  },
  {
    id: "1N5822",
    title: "1N5822",
    manufacturer: "JEDEC / onsemi / Vishay",
    package: "DO-201AD",
    description: "Силовий діод Шотткі 3 А для імпульсних БЖ (40 В, 3 А)",
    parameters: { forwardVoltage: 0.35, onResistance: 0.055, offResistance: 2e7, idealityFactor: 1.15, referenceCurrent: 0.3, maxVoltage: 40, maxCurrent: 3.0, package: "DO-201AD" },
  },
  {
    id: "BAT54",
    title: "BAT54",
    manufacturer: "Nexperia / Vishay",
    package: "SOT-23",
    description: "Малосигнальний SMD діод Шотткі для захисту входів (30 В, 200 мА)",
    parameters: { forwardVoltage: 0.32, onResistance: 1.8, offResistance: 1e8, idealityFactor: 1.1, referenceCurrent: 0.001, maxVoltage: 30, maxCurrent: 0.2, package: "SOT-23" },
  },
  {
    id: "BAT85",
    title: "BAT85",
    manufacturer: "Vishay / Nexperia",
    package: "DO-35",
    description: "Малосигнальний аксіальний діод Шотткі (30 В, 200 мА)",
    parameters: { forwardVoltage: 0.34, onResistance: 1.8, offResistance: 1e8, idealityFactor: 1.12, referenceCurrent: 0.001, maxVoltage: 30, maxCurrent: 0.2, package: "DO-35" },
  },
  {
    id: "BAT43",
    title: "BAT43",
    manufacturer: "STMicroelectronics / Vishay",
    package: "DO-35",
    description: "Низькопороговий сигнальний діод Шотткі (30 В, 200 мА, Vf ≈ 0.29 В)",
    parameters: { forwardVoltage: 0.29, onResistance: 1.5, offResistance: 1e8, idealityFactor: 1.08, referenceCurrent: 0.002, maxVoltage: 30, maxCurrent: 0.2, package: "DO-35" },
  },
  {
    id: "SS14",
    title: "SS14",
    manufacturer: "Vishay / onsemi",
    package: "SMA",
    description: "SMD діод Шотткі 1 А для захисту від переполюсовки (40 В, 1 А)",
    parameters: { forwardVoltage: 0.36, onResistance: 0.14, offResistance: 4e7, idealityFactor: 1.15, referenceCurrent: 0.1, maxVoltage: 40, maxCurrent: 1.0, package: "SMA" },
  },
  {
    id: "SS34",
    title: "SS34",
    manufacturer: "Vishay / onsemi",
    package: "SMC",
    description: "Силовий SMD діод Шотткі 3 А для buck/boost (40 В, 3 А)",
    parameters: { forwardVoltage: 0.35, onResistance: 0.055, offResistance: 2e7, idealityFactor: 1.15, referenceCurrent: 0.3, maxVoltage: 40, maxCurrent: 3.0, package: "SMC" },
  },
  {
    id: "SB560",
    title: "SB560",
    manufacturer: "Vishay / Diodes Inc.",
    package: "DO-201AD",
    description: "Потужний аксіальний діод Шотткі (60 В, 5 А)",
    parameters: { forwardVoltage: 0.45, onResistance: 0.04, offResistance: 3e7, idealityFactor: 1.18, referenceCurrent: 0.5, maxVoltage: 60, maxCurrent: 5.0, package: "DO-201AD" },
  },
  {
    id: "MBR1045",
    title: "MBR1045",
    manufacturer: "onsemi / Vishay",
    package: "TO-220AC",
    description: "Силовий діод Шотткі 10 А у корпусі TO-220 (45 В, 10 А)",
    parameters: { forwardVoltage: 0.42, onResistance: 0.02, offResistance: 1e7, idealityFactor: 1.16, referenceCurrent: 1.0, maxVoltage: 45, maxCurrent: 10.0, package: "TO-220AC" },
  },
  {
    id: "SR560",
    title: "SR560",
    manufacturer: "Taiwan Semi / Diotec",
    package: "DO-201AD",
    description: "Силовий випрямний діод Шотткі (60 В, 5 А)",
    parameters: { forwardVoltage: 0.46, onResistance: 0.045, offResistance: 3e7, idealityFactor: 1.18, referenceCurrent: 0.5, maxVoltage: 60, maxCurrent: 5.0, package: "DO-201AD" },
  },
  {
    id: "1N5711",
    title: "1N5711",
    manufacturer: "STMicroelectronics / Vishay",
    package: "DO-35",
    description: "ВЧ/детекторний діод Шотткі з малою ємністю (70 В, 15 мА)",
    parameters: { forwardVoltage: 0.41, onResistance: 12.0, offResistance: 5e8, idealityFactor: 1.08, referenceCurrent: 0.001, maxVoltage: 70, maxCurrent: 0.015, package: "DO-35" },
  },
  {
    id: "SD103A",
    title: "SD103A",
    manufacturer: "Vishay / Diodes Inc.",
    package: "DO-35",
    description: "Малосигнальний діод Шотткі з підвищеним струмом (40 В, 350 мА)",
    parameters: { forwardVoltage: 0.37, onResistance: 0.9, offResistance: 1e8, idealityFactor: 1.12, referenceCurrent: 0.02, maxVoltage: 40, maxCurrent: 0.35, package: "DO-35" },
  },
  {
    id: "MBRS340",
    title: "MBRS340",
    manufacturer: "onsemi",
    package: "SMC",
    description: "Потужний SMD діод Шотткі для імпульсних джерел (40 В, 3 А)",
    parameters: { forwardVoltage: 0.36, onResistance: 0.055, offResistance: 2e7, idealityFactor: 1.15, referenceCurrent: 0.3, maxVoltage: 40, maxCurrent: 3.0, package: "SMC" },
  },
];

// ============================================================================
// 3. ZENER DIODES & SHUNT REFERENCES (A_ZENER_DIODE) — 20 parts
// ============================================================================

export const CATALOG_ZENER_MODELS: CatalogDeviceModel[] = [
  {
    id: "GENERIC_ZENER",
    title: "Generic Zener 5.1 V",
    manufacturer: "Standard",
    package: "GENERIC",
    description: "Універсальний навчальний стабілітрон (Vz = 5.1 В, 0.5 Вт)",
    parameters: { zenerVoltage: 5.1, forwardVoltage: 0.7, onResistance: 5.0, offResistance: 1e9, maxPower: 0.5, maxCurrent: 0.09, package: "GENERIC" },
  },
  {
    id: "BZX55C2V7",
    title: "BZX55C2V7 (2.7 V)",
    manufacturer: "Vishay / onsemi",
    package: "DO-35",
    description: "Стабілітрон 2.7 В, 500 мВт (±5%)",
    parameters: { zenerVoltage: 2.7, forwardVoltage: 0.72, onResistance: 40.0, offResistance: 1e9, maxPower: 0.5, maxCurrent: 0.16, package: "DO-35" },
  },
  {
    id: "1N4728A",
    title: "1N4728A (3.3 V)",
    manufacturer: "JEDEC / Vishay / onsemi",
    package: "DO-41",
    description: "Силовий стабілітрон 3.3 В, 1 Вт (±5%)",
    parameters: { zenerVoltage: 3.3, forwardVoltage: 0.75, onResistance: 10.0, offResistance: 1e9, maxPower: 1.0, maxCurrent: 0.276, package: "DO-41" },
  },
  {
    id: "BZX55C3V6",
    title: "BZX55C3V6 (3.6 V)",
    manufacturer: "Vishay / onsemi",
    package: "DO-35",
    description: "Стабілітрон 3.6 В, 500 мВт для захисту 3.3 В логіки",
    parameters: { zenerVoltage: 3.6, forwardVoltage: 0.72, onResistance: 35.0, offResistance: 1e9, maxPower: 0.5, maxCurrent: 0.125, package: "DO-35" },
  },
  {
    id: "BZX55C3V9",
    title: "BZX55C3V9 (3.9 V)",
    manufacturer: "Vishay / onsemi",
    package: "DO-35",
    description: "Стабілітрон 3.9 В, 500 мВт (±5%)",
    parameters: { zenerVoltage: 3.9, forwardVoltage: 0.72, onResistance: 30.0, offResistance: 1e9, maxPower: 0.5, maxCurrent: 0.115, package: "DO-35" },
  },
  {
    id: "BZX55C4V7",
    title: "BZX55C4V7 (4.7 V)",
    manufacturer: "Vishay / onsemi",
    package: "DO-35",
    description: "Стабілітрон 4.7 В, 500 мВт з малим температурним дрейфом",
    parameters: { zenerVoltage: 4.7, forwardVoltage: 0.72, onResistance: 22.0, offResistance: 1e9, maxPower: 0.5, maxCurrent: 0.095, package: "DO-35" },
  },
  {
    id: "1N4733A",
    title: "1N4733A (5.1 V)",
    manufacturer: "JEDEC / Vishay / onsemi",
    package: "DO-41",
    description: "Популярний стабілітрон 5.1 В, 1 Вт (±5%)",
    parameters: { zenerVoltage: 5.1, forwardVoltage: 0.75, onResistance: 7.0, offResistance: 1e9, maxPower: 1.0, maxCurrent: 0.178, package: "DO-41" },
  },
  {
    id: "BZX55C5V6",
    title: "BZX55C5V6 (5.6 V)",
    manufacturer: "Vishay / onsemi",
    package: "DO-35",
    description: "Термостабільний стабілітрон 5.6 В, 500 мВт",
    parameters: { zenerVoltage: 5.6, forwardVoltage: 0.72, onResistance: 12.0, offResistance: 1e9, maxPower: 0.5, maxCurrent: 0.08, package: "DO-35" },
  },
  {
    id: "1N4735A",
    title: "1N4735A (6.2 V)",
    manufacturer: "JEDEC / Vishay / onsemi",
    package: "DO-41",
    description: "Стабілітрон 6.2 В, 1 Вт із низьким динамічним опором",
    parameters: { zenerVoltage: 6.2, forwardVoltage: 0.75, onResistance: 2.0, offResistance: 1e9, maxPower: 1.0, maxCurrent: 0.146, package: "DO-41" },
  },
  {
    id: "BZX55C6V8",
    title: "BZX55C6V8 (6.8 V)",
    manufacturer: "Vishay / onsemi",
    package: "DO-35",
    description: "Стабілітрон 6.8 В, 500 мВт (±5%)",
    parameters: { zenerVoltage: 6.8, forwardVoltage: 0.72, onResistance: 8.0, offResistance: 1e9, maxPower: 0.5, maxCurrent: 0.066, package: "DO-35" },
  },
  {
    id: "1N4737A",
    title: "1N4737A (7.5 V)",
    manufacturer: "JEDEC / Vishay / onsemi",
    package: "DO-41",
    description: "Стабілітрон 7.5 В, 1 Вт (±5%)",
    parameters: { zenerVoltage: 7.5, forwardVoltage: 0.75, onResistance: 2.0, offResistance: 1e9, maxPower: 1.0, maxCurrent: 0.121, package: "DO-41" },
  },
  {
    id: "BZX55C8V2",
    title: "BZX55C8V2 (8.2 V)",
    manufacturer: "Vishay / onsemi",
    package: "DO-35",
    description: "Стабілітрон 8.2 В, 500 мВт (±5%)",
    parameters: { zenerVoltage: 8.2, forwardVoltage: 0.72, onResistance: 8.0, offResistance: 1e9, maxPower: 0.5, maxCurrent: 0.055, package: "DO-35" },
  },
  {
    id: "1N4739A",
    title: "1N4739A (9.1 V)",
    manufacturer: "JEDEC / Vishay / onsemi",
    package: "DO-41",
    description: "Стабілітрон 9.1 В, 1 Вт (±5%)",
    parameters: { zenerVoltage: 9.1, forwardVoltage: 0.75, onResistance: 5.0, offResistance: 1e9, maxPower: 1.0, maxCurrent: 0.1, package: "DO-41" },
  },
  {
    id: "1N4740A",
    title: "1N4740A (10 V)",
    manufacturer: "JEDEC / Vishay / onsemi",
    package: "DO-41",
    description: "Стабілітрон 10 В, 1 Вт (±5%)",
    parameters: { zenerVoltage: 10.0, forwardVoltage: 0.75, onResistance: 7.0, offResistance: 1e9, maxPower: 1.0, maxCurrent: 0.091, package: "DO-41" },
  },
  {
    id: "1N4742A",
    title: "1N4742A (12 V)",
    manufacturer: "JEDEC / Vishay / onsemi",
    package: "DO-41",
    description: "Стабілітрон 12 В, 1 Вт для захисту затворів MOSFET",
    parameters: { zenerVoltage: 12.0, forwardVoltage: 0.75, onResistance: 9.0, offResistance: 1e9, maxPower: 1.0, maxCurrent: 0.076, package: "DO-41" },
  },
  {
    id: "1N4744A",
    title: "1N4744A (15 V)",
    manufacturer: "JEDEC / Vishay / onsemi",
    package: "DO-41",
    description: "Стабілітрон 15 В, 1 Вт (±5%)",
    parameters: { zenerVoltage: 15.0, forwardVoltage: 0.75, onResistance: 14.0, offResistance: 1e9, maxPower: 1.0, maxCurrent: 0.061, package: "DO-41" },
  },
  {
    id: "1N4746A",
    title: "1N4746A (18 V)",
    manufacturer: "JEDEC / Vishay / onsemi",
    package: "DO-41",
    description: "Стабілітрон 18 В, 1 Вт (±5%)",
    parameters: { zenerVoltage: 18.0, forwardVoltage: 0.75, onResistance: 20.0, offResistance: 1e9, maxPower: 1.0, maxCurrent: 0.05, package: "DO-41" },
  },
  {
    id: "1N4747A",
    title: "1N4747A (20 V)",
    manufacturer: "JEDEC / Vishay / onsemi",
    package: "DO-41",
    description: "Стабілітрон 20 В, 1 Вт (±5%)",
    parameters: { zenerVoltage: 20.0, forwardVoltage: 0.75, onResistance: 22.0, offResistance: 1e9, maxPower: 1.0, maxCurrent: 0.045, package: "DO-41" },
  },
  {
    id: "1N4749A",
    title: "1N4749A (24 V)",
    manufacturer: "JEDEC / Vishay / onsemi",
    package: "DO-41",
    description: "Стабілітрон 24 В, 1 Вт (±5%)",
    parameters: { zenerVoltage: 24.0, forwardVoltage: 0.75, onResistance: 25.0, offResistance: 1e9, maxPower: 1.0, maxCurrent: 0.038, package: "DO-41" },
  },
  {
    id: "TL431",
    title: "TL431 (2.5 V Shunt Ref)",
    manufacturer: "Texas Instruments / onsemi",
    package: "TO-92",
    description: "Прецизійне паралельне опорне джерело 2.495 В (Zka = 0.22 Ом, до 100 мА)",
    parameters: { zenerVoltage: 2.495, forwardVoltage: 0.75, onResistance: 0.22, offResistance: 1e9, maxPower: 0.7, maxCurrent: 0.1, package: "TO-92" },
  },
];

// ============================================================================
// 4. LIGHT-EMITTING DIODES (A_LED) — 15 parts
// ============================================================================

export const CATALOG_LED_MODELS: CatalogDeviceModel[] = [
  {
    id: "LED_RED_5MM",
    title: "Red 5mm (1.9 V)",
    manufacturer: "Standard Opto",
    package: "5mm T-1 3/4",
    description: "Стандартний червоний світлодіод 5 мм (635 нм, Vf = 1.9 В @ 20 мА)",
    parameters: { forwardVoltage: 1.9, onResistance: 10.0, offResistance: 1e9, idealityFactor: 1.9, referenceCurrent: 0.02, maxCurrent: 0.03, maxPower: 0.075, wavelengthNm: 635, color: "#ff3434", package: "5mm T-1 3/4" },
  },
  {
    id: "LED_RED_HE",
    title: "High-Eff Red 5mm (2.0 V)",
    manufacturer: "Standard Opto",
    package: "5mm T-1 3/4",
    description: "Високоефективний червоний AlInGaP LED (625 нм, Vf = 2.0 В @ 20 мА)",
    parameters: { forwardVoltage: 2.0, onResistance: 9.0, offResistance: 1e9, idealityFactor: 2.0, referenceCurrent: 0.02, maxCurrent: 0.03, maxPower: 0.075, wavelengthNm: 625, color: "#ff2424", package: "5mm T-1 3/4" },
  },
  {
    id: "LED_ORANGE_5MM",
    title: "Orange 5mm (2.1 V)",
    manufacturer: "Standard Opto",
    package: "5mm T-1 3/4",
    description: "Помаранчевий світлодіод 5 мм (605 нм, Vf = 2.1 В @ 20 мА)",
    parameters: { forwardVoltage: 2.1, onResistance: 10.0, offResistance: 1e9, idealityFactor: 2.0, referenceCurrent: 0.02, maxCurrent: 0.03, maxPower: 0.08, wavelengthNm: 605, color: "#ff6b1a", package: "5mm T-1 3/4" },
  },
  {
    id: "LED_AMBER_5MM",
    title: "Amber 5mm (2.1 V)",
    manufacturer: "Standard Opto",
    package: "5mm T-1 3/4",
    description: "Бурштиновий світлодіод 5 мм (595 нм, Vf = 2.1 В @ 20 мА)",
    parameters: { forwardVoltage: 2.1, onResistance: 10.0, offResistance: 1e9, idealityFactor: 2.0, referenceCurrent: 0.02, maxCurrent: 0.03, maxPower: 0.08, wavelengthNm: 595, color: "#ff9f1a", package: "5mm T-1 3/4" },
  },
  {
    id: "LED_YELLOW_5MM",
    title: "Yellow 5mm (2.1 V)",
    manufacturer: "Standard Opto",
    package: "5mm T-1 3/4",
    description: "Жовтий індикаторний світлодіод 5 мм (588 нм, Vf = 2.1 В @ 20 мА)",
    parameters: { forwardVoltage: 2.1, onResistance: 11.0, offResistance: 1e9, idealityFactor: 2.0, referenceCurrent: 0.02, maxCurrent: 0.03, maxPower: 0.08, wavelengthNm: 588, color: "#ffd23f", package: "5mm T-1 3/4" },
  },
  {
    id: "LED_YELLOW_GREEN_5MM",
    title: "Yellow-Green 5mm (2.2 V)",
    manufacturer: "Standard Opto",
    package: "5mm T-1 3/4",
    description: "Класичний жовто-зелений GaP світлодіод (568 нм, Vf = 2.2 В @ 20 мА)",
    parameters: { forwardVoltage: 2.2, onResistance: 12.0, offResistance: 1e9, idealityFactor: 2.1, referenceCurrent: 0.02, maxCurrent: 0.03, maxPower: 0.085, wavelengthNm: 568, color: "#8ce038", package: "5mm T-1 3/4" },
  },
  {
    id: "LED_PURE_GREEN_5MM",
    title: "Pure Green 5mm (3.0 V)",
    manufacturer: "Standard Opto",
    package: "5mm T-1 3/4",
    description: "Яскравий чисто-зелений InGaN світлодіод (525 нм, Vf = 3.0 В @ 20 мА)",
    parameters: { forwardVoltage: 3.0, onResistance: 15.0, offResistance: 1e9, idealityFactor: 2.8, referenceCurrent: 0.02, maxCurrent: 0.03, maxPower: 0.1, wavelengthNm: 525, color: "#22d45b", package: "5mm T-1 3/4" },
  },
  {
    id: "LED_CYAN_5MM",
    title: "Cyan 5mm (3.1 V)",
    manufacturer: "Standard Opto",
    package: "5mm T-1 3/4",
    description: "Бірюзовий (Cyan) InGaN світлодіод (505 нм, Vf = 3.1 В @ 20 мА)",
    parameters: { forwardVoltage: 3.1, onResistance: 15.0, offResistance: 1e9, idealityFactor: 2.9, referenceCurrent: 0.02, maxCurrent: 0.03, maxPower: 0.1, wavelengthNm: 505, color: "#18d6e0", package: "5mm T-1 3/4" },
  },
  {
    id: "LED_BLUE_5MM",
    title: "Blue 5mm (3.2 V)",
    manufacturer: "Standard Opto",
    package: "5mm T-1 3/4",
    description: "Синій InGaN світлодіод 5 мм (465 нм, Vf = 3.2 В @ 20 мА)",
    parameters: { forwardVoltage: 3.2, onResistance: 15.0, offResistance: 1e9, idealityFactor: 3.0, referenceCurrent: 0.02, maxCurrent: 0.03, maxPower: 0.11, wavelengthNm: 465, color: "#2f7dff", package: "5mm T-1 3/4" },
  },
  {
    id: "LED_WHITE_5MM",
    title: "White 5mm (3.3 V)",
    manufacturer: "Standard Opto",
    package: "5mm T-1 3/4",
    description: "Холодний білий світлодіод 6000K (Vf = 3.3 В @ 20 мА)",
    parameters: { forwardVoltage: 3.3, onResistance: 16.0, offResistance: 1e9, idealityFactor: 3.0, referenceCurrent: 0.02, maxCurrent: 0.03, maxPower: 0.11, wavelengthNm: 550, color: "#f3f7ff", package: "5mm T-1 3/4" },
  },
  {
    id: "LED_WARM_WHITE_5MM",
    title: "Warm White 5mm (3.2 V)",
    manufacturer: "Standard Opto",
    package: "5mm T-1 3/4",
    description: "Теплий білий світлодіод 3000K (Vf = 3.2 В @ 20 мА)",
    parameters: { forwardVoltage: 3.2, onResistance: 16.0, offResistance: 1e9, idealityFactor: 3.0, referenceCurrent: 0.02, maxCurrent: 0.03, maxPower: 0.11, wavelengthNm: 580, color: "#fff1d0", package: "5mm T-1 3/4" },
  },
  {
    id: "LED_UV_395",
    title: "UV 395nm 5mm (3.6 V)",
    manufacturer: "Standard Opto",
    package: "5mm T-1 3/4",
    description: "Ультрафіолетовий світлодіод 395 нм (Vf = 3.6 В @ 20 мА)",
    parameters: { forwardVoltage: 3.6, onResistance: 18.0, offResistance: 1e9, idealityFactor: 3.2, referenceCurrent: 0.02, maxCurrent: 0.025, maxPower: 0.1, wavelengthNm: 395, color: "#8f45ff", package: "5mm T-1 3/4" },
  },
  {
    id: "LED_RED_LOW_CURRENT",
    title: "Low-Current Red 2mA (1.8 V)",
    manufacturer: "Kingbright / Vishay",
    package: "3mm T-1",
    description: "Малострумовий червоний LED для батарейних схем (Vf = 1.8 В @ 2 мА)",
    parameters: { forwardVoltage: 1.8, onResistance: 22.0, offResistance: 1e9, idealityFactor: 1.85, referenceCurrent: 0.002, maxCurrent: 0.01, maxPower: 0.025, wavelengthNm: 635, color: "#ff3b3b", package: "3mm T-1" },
  },
  {
    id: "LED_WHITE_1W",
    title: "High-Power White 1W (350 mA)",
    manufacturer: "Standard Power LED",
    package: "Star 1W",
    description: "Потужний білий освітлювальний світлодіод 1 Вт (Vf = 3.3 В @ 350 мА)",
    parameters: { forwardVoltage: 3.3, onResistance: 1.2, offResistance: 1e9, idealityFactor: 2.9, referenceCurrent: 0.35, maxCurrent: 0.35, maxPower: 1.2, wavelengthNm: 550, color: "#ffffff", package: "Star 1W" },
  },
  {
    id: "LED_GREEN_0805",
    title: "SMD 0805 Green (2.1 V)",
    manufacturer: "Standard Opto",
    package: "SMD 0805",
    description: "Компактний SMD 0805 зелений індикаторний світлодіод (570 нм, 20 мА)",
    parameters: { forwardVoltage: 2.1, onResistance: 12.0, offResistance: 1e9, idealityFactor: 2.1, referenceCurrent: 0.02, maxCurrent: 0.025, maxPower: 0.065, wavelengthNm: 570, color: "#32d35a", package: "SMD 0805" },
  },
];

// ============================================================================
// 5. NPN BIPOLAR JUNCTION TRANSISTORS (A_NPN) — 24 parts
// ============================================================================

export const CATALOG_NPN_MODELS: CatalogDeviceModel[] = [
  {
    id: "GENERIC_NPN",
    title: "Generic NPN",
    manufacturer: "Standard",
    package: "GENERIC",
    description: "Навчальна універсальна модель NPN-транзистора (40 В, 200 мА, β = 100)",
    parameters: { beta: 100, baseEmitterVoltage: 0.65, baseResistance: 25, saturationVoltage: 0.2, earlyVoltage: 80, onResistance: 5, offResistance: 1e9, maxVoltage: 40, maxCurrent: 0.2, maxPower: 0.5, transitionFreqHz: 250e6, package: "GENERIC" },
  },
  {
    id: "2N3904",
    title: "2N3904",
    manufacturer: "JEDEC / onsemi / Diotec",
    package: "TO-92",
    description: "Малосигнальний універсальний NPN (40 В, 200 мА, β ≈ 150, fT = 300 МГц)",
    parameters: { beta: 150, baseEmitterVoltage: 0.65, baseResistance: 20, saturationVoltage: 0.2, earlyVoltage: 100, onResistance: 8, offResistance: 1e9, maxVoltage: 40, maxCurrent: 0.2, maxPower: 0.625, transitionFreqHz: 300e6, package: "TO-92" },
  },
  {
    id: "PN2222A",
    title: "PN2222A",
    manufacturer: "onsemi / Central Semi",
    package: "TO-92",
    description: "Універсальний NPN для підсилювачів і ключів (40 В, 600 мА, fT = 300 МГц)",
    parameters: { beta: 150, baseEmitterVoltage: 0.67, baseResistance: 15, saturationVoltage: 0.25, earlyVoltage: 80, onResistance: 2.0, offResistance: 1e9, maxVoltage: 40, maxCurrent: 0.6, maxPower: 0.625, transitionFreqHz: 300e6, package: "TO-92" },
  },
  {
    id: "2N2222A",
    title: "2N2222A",
    manufacturer: "JEDEC / STMicro / Central",
    package: "TO-18",
    description: "Класичний NPN у металевому корпусі TO-18 (40 В, 800 мА, β ≈ 150)",
    parameters: { beta: 150, baseEmitterVoltage: 0.67, baseResistance: 12, saturationVoltage: 0.25, earlyVoltage: 80, onResistance: 1.5, offResistance: 1e9, maxVoltage: 40, maxCurrent: 0.8, maxPower: 0.5, transitionFreqHz: 300e6, package: "TO-18" },
  },
  {
    id: "BC546B",
    title: "BC546B",
    manufacturer: "Nexperia / onsemi",
    package: "TO-92",
    description: "Підвищеновольтний малосигнальний NPN (65 В, 100 мА, β ≈ 290)",
    parameters: { beta: 290, baseEmitterVoltage: 0.65, baseResistance: 22, saturationVoltage: 0.2, earlyVoltage: 100, onResistance: 8, offResistance: 1e9, maxVoltage: 65, maxCurrent: 0.1, maxPower: 0.5, transitionFreqHz: 300e6, package: "TO-92" },
  },
  {
    id: "BC547B",
    title: "BC547B",
    manufacturer: "Nexperia / onsemi",
    package: "TO-92",
    description: "Популярний європейський малосигнальний NPN (45 В, 100 мА, β ≈ 290)",
    parameters: { beta: 290, baseEmitterVoltage: 0.65, baseResistance: 22, saturationVoltage: 0.2, earlyVoltage: 90, onResistance: 8, offResistance: 1e9, maxVoltage: 45, maxCurrent: 0.1, maxPower: 0.5, transitionFreqHz: 300e6, package: "TO-92" },
  },
  {
    id: "BC548B",
    title: "BC548B",
    manufacturer: "Nexperia / onsemi",
    package: "TO-92",
    description: "Малосигнальний NPN загального призначення (30 В, 100 мА, β ≈ 290)",
    parameters: { beta: 290, baseEmitterVoltage: 0.65, baseResistance: 22, saturationVoltage: 0.2, earlyVoltage: 80, onResistance: 8, offResistance: 1e9, maxVoltage: 30, maxCurrent: 0.1, maxPower: 0.5, transitionFreqHz: 300e6, package: "TO-92" },
  },
  {
    id: "BC549C",
    title: "BC549C",
    manufacturer: "Nexperia / onsemi",
    package: "TO-92",
    description: "Малошумний аудіо NPN із високим підсиленням (30 В, 100 мА, β ≈ 520)",
    parameters: { beta: 520, baseEmitterVoltage: 0.65, baseResistance: 25, saturationVoltage: 0.2, earlyVoltage: 80, onResistance: 10, offResistance: 1e9, maxVoltage: 30, maxCurrent: 0.1, maxPower: 0.5, transitionFreqHz: 300e6, package: "TO-92" },
  },
  {
    id: "BC550C",
    title: "BC550C",
    manufacturer: "Nexperia / onsemi",
    package: "TO-92",
    description: "Малошумний аудіо NPN 45 В високого підсилення (45 В, 100 мА, β ≈ 520)",
    parameters: { beta: 520, baseEmitterVoltage: 0.65, baseResistance: 25, saturationVoltage: 0.2, earlyVoltage: 90, onResistance: 10, offResistance: 1e9, maxVoltage: 45, maxCurrent: 0.1, maxPower: 0.5, transitionFreqHz: 300e6, package: "TO-92" },
  },
  {
    id: "BC337-40",
    title: "BC337-40",
    manufacturer: "onsemi / Nexperia",
    package: "TO-92",
    description: "Сильнострумовий TO-92 NPN-ключ з високим β (45 В, 800 мА, β ≈ 400)",
    parameters: { beta: 400, baseEmitterVoltage: 0.67, baseResistance: 12, saturationVoltage: 0.3, earlyVoltage: 70, onResistance: 1.0, offResistance: 1e9, maxVoltage: 45, maxCurrent: 0.8, maxPower: 0.625, transitionFreqHz: 210e6, package: "TO-92" },
  },
  {
    id: "2N4401",
    title: "2N4401",
    manufacturer: "JEDEC / onsemi",
    package: "TO-92",
    description: "Ключовий NPN середнього струму (40 В, 600 мА, β ≈ 150)",
    parameters: { beta: 150, baseEmitterVoltage: 0.67, baseResistance: 14, saturationVoltage: 0.25, earlyVoltage: 80, onResistance: 1.5, offResistance: 1e9, maxVoltage: 40, maxCurrent: 0.6, maxPower: 0.625, transitionFreqHz: 250e6, package: "TO-92" },
  },
  {
    id: "S8050",
    title: "S8050",
    manufacturer: "onsemi / CJ",
    package: "TO-92",
    description: "Поширений NPN для драйверів реле й світлодіодів (25 В, 700 мА)",
    parameters: { beta: 180, baseEmitterVoltage: 0.68, baseResistance: 12, saturationVoltage: 0.25, earlyVoltage: 70, onResistance: 1.2, offResistance: 1e9, maxVoltage: 25, maxCurrent: 0.7, maxPower: 0.625, transitionFreqHz: 150e6, package: "TO-92" },
  },
  {
    id: "SS9013",
    title: "SS9013",
    manufacturer: "onsemi",
    package: "TO-92",
    description: "Підсилювальний і ключовий NPN (25 В, 500 мА, β ≈ 160)",
    parameters: { beta: 160, baseEmitterVoltage: 0.67, baseResistance: 15, saturationVoltage: 0.25, earlyVoltage: 75, onResistance: 1.6, offResistance: 1e9, maxVoltage: 25, maxCurrent: 0.5, maxPower: 0.625, transitionFreqHz: 150e6, package: "TO-92" },
  },
  {
    id: "SS9014",
    title: "SS9014",
    manufacturer: "onsemi",
    package: "TO-92",
    description: "Малошумний попередній підсилювач NPN (45 В, 100 мА, β ≈ 300)",
    parameters: { beta: 300, baseEmitterVoltage: 0.65, baseResistance: 22, saturationVoltage: 0.2, earlyVoltage: 85, onResistance: 8, offResistance: 1e9, maxVoltage: 45, maxCurrent: 0.1, maxPower: 0.45, transitionFreqHz: 270e6, package: "TO-92" },
  },
  {
    id: "2SC1815",
    title: "2SC1815",
    manufacturer: "Toshiba / сумісні",
    package: "TO-92",
    description: "Класичний аудіо/загального призначення NPN (50 В, 150 мА, β ≈ 200)",
    parameters: { beta: 200, baseEmitterVoltage: 0.65, baseResistance: 20, saturationVoltage: 0.2, earlyVoltage: 90, onResistance: 6, offResistance: 1e9, maxVoltage: 50, maxCurrent: 0.15, maxPower: 0.4, transitionFreqHz: 80e6, package: "TO-92" },
  },
  {
    id: "2N5551",
    title: "2N5551",
    manufacturer: "JEDEC / onsemi",
    package: "TO-92",
    description: "Високовольтний малосигнальний NPN для аудіо УМЗЧ (160 В, 600 мА)",
    parameters: { beta: 120, baseEmitterVoltage: 0.68, baseResistance: 18, saturationVoltage: 0.25, earlyVoltage: 120, onResistance: 2.5, offResistance: 1e9, maxVoltage: 160, maxCurrent: 0.6, maxPower: 0.625, transitionFreqHz: 100e6, package: "TO-92" },
  },
  {
    id: "MPSA42",
    title: "MPSA42",
    manufacturer: "onsemi / Central Semi",
    package: "TO-92",
    description: "Високовольтний NPN 300 В для індикаторів і драйверів (300 В, 500 мА)",
    parameters: { beta: 80, baseEmitterVoltage: 0.68, baseResistance: 20, saturationVoltage: 0.4, earlyVoltage: 150, onResistance: 4.0, offResistance: 1e9, maxVoltage: 300, maxCurrent: 0.5, maxPower: 0.625, transitionFreqHz: 50e6, package: "TO-92" },
  },
  {
    id: "BD139",
    title: "BD139",
    manufacturer: "STMicroelectronics / onsemi",
    package: "TO-126",
    description: "Транзистор середньої потужності для драйверів і УМЗЧ (80 В, 1.5 А)",
    parameters: { beta: 100, baseEmitterVoltage: 0.7, baseResistance: 10, saturationVoltage: 0.35, earlyVoltage: 80, onResistance: 0.8, offResistance: 1e9, maxVoltage: 80, maxCurrent: 1.5, maxPower: 12.5, transitionFreqHz: 190e6, package: "TO-126" },
  },
  {
    id: "TIP31C",
    title: "TIP31C",
    manufacturer: "STMicroelectronics / onsemi",
    package: "TO-220",
    description: "Силовий NPN середньої потужності (100 В, 3 А, 40 Вт)",
    parameters: { beta: 50, baseEmitterVoltage: 0.75, baseResistance: 8, saturationVoltage: 0.6, earlyVoltage: 70, onResistance: 0.4, offResistance: 1e9, maxVoltage: 100, maxCurrent: 3.0, maxPower: 40.0, transitionFreqHz: 3e6, package: "TO-220" },
  },
  {
    id: "TIP41C",
    title: "TIP41C",
    manufacturer: "STMicroelectronics / onsemi",
    package: "TO-220",
    description: "Силовий NPN для лінійних стабілізаторів і УМЗЧ (100 В, 6 А, 65 Вт)",
    parameters: { beta: 40, baseEmitterVoltage: 0.8, baseResistance: 6, saturationVoltage: 0.7, earlyVoltage: 70, onResistance: 0.25, offResistance: 1e9, maxVoltage: 100, maxCurrent: 6.0, maxPower: 65.0, transitionFreqHz: 3e6, package: "TO-220" },
  },
  {
    id: "2N3055",
    title: "2N3055",
    manufacturer: "JEDEC / onsemi / STMicro",
    package: "TO-3",
    description: "Легендарний силовий NPN у корпусі TO-3 (60 В, 15 А, 115 Вт)",
    parameters: { beta: 45, baseEmitterVoltage: 0.85, baseResistance: 5, saturationVoltage: 0.8, earlyVoltage: 60, onResistance: 0.12, offResistance: 1e9, maxVoltage: 60, maxCurrent: 15.0, maxPower: 115.0, transitionFreqHz: 2.5e6, package: "TO-3" },
  },
  {
    id: "TIP120",
    title: "TIP120 (Darlington)",
    manufacturer: "STMicroelectronics / onsemi",
    package: "TO-220",
    description: "Силовий складений NPN Дарлінгтона (60 В, 5 А, β ≈ 1000)",
    parameters: { beta: 1000, baseEmitterVoltage: 1.3, baseResistance: 40, saturationVoltage: 1.0, earlyVoltage: 80, onResistance: 0.5, offResistance: 1e9, maxVoltage: 60, maxCurrent: 5.0, maxPower: 65.0, transitionFreqHz: 4e6, package: "TO-220" },
  },
  {
    id: "2N5088",
    title: "2N5088",
    manufacturer: "JEDEC / onsemi",
    package: "TO-92",
    description: "Надмалошумний аудіо NPN із дуже високим β (30 В, 50 мА, β ≈ 600)",
    parameters: { beta: 600, baseEmitterVoltage: 0.64, baseResistance: 25, saturationVoltage: 0.2, earlyVoltage: 90, onResistance: 12, offResistance: 1e9, maxVoltage: 30, maxCurrent: 0.05, maxPower: 0.625, transitionFreqHz: 50e6, package: "TO-92" },
  },
  {
    id: "MJE13003",
    title: "MJE13003",
    manufacturer: "STMicroelectronics / onsemi",
    package: "TO-126",
    description: "Високовольтний ключовий NPN для мережевих ІБЖ (400 В, 1.5 А)",
    parameters: { beta: 25, baseEmitterVoltage: 0.78, baseResistance: 12, saturationVoltage: 0.5, earlyVoltage: 120, onResistance: 0.8, offResistance: 1e9, maxVoltage: 400, maxCurrent: 1.5, maxPower: 40.0, transitionFreqHz: 4e6, package: "TO-126" },
  },
];

// ============================================================================
// 6. PNP BIPOLAR JUNCTION TRANSISTORS (A_PNP) — 20 parts
// ============================================================================

export const CATALOG_PNP_MODELS: CatalogDeviceModel[] = [
  {
    id: "GENERIC_PNP",
    title: "Generic PNP",
    manufacturer: "Standard",
    package: "GENERIC",
    description: "Навчальна універсальна модель PNP-транзистора (40 В, 200 мА, β = 100)",
    parameters: { beta: 100, baseEmitterVoltage: 0.65, baseResistance: 25, saturationVoltage: 0.2, earlyVoltage: 80, onResistance: 5, offResistance: 1e9, maxVoltage: 40, maxCurrent: 0.2, maxPower: 0.5, transitionFreqHz: 200e6, package: "GENERIC" },
  },
  {
    id: "2N3906",
    title: "2N3906",
    manufacturer: "JEDEC / onsemi / Diotec",
    package: "TO-92",
    description: "Комплементарний малосигнальний PNP до 2N3904 (40 В, 200 мА, β ≈ 150)",
    parameters: { beta: 150, baseEmitterVoltage: 0.65, baseResistance: 20, saturationVoltage: 0.2, earlyVoltage: 80, onResistance: 8, offResistance: 1e9, maxVoltage: 40, maxCurrent: 0.2, maxPower: 0.625, transitionFreqHz: 250e6, package: "TO-92" },
  },
  {
    id: "2N2907A",
    title: "2N2907A",
    manufacturer: "JEDEC / STMicro / Central",
    package: "TO-18",
    description: "Комплементарний PNP до 2N2222A у TO-18 (60 В, 600 мА, β ≈ 150)",
    parameters: { beta: 150, baseEmitterVoltage: 0.67, baseResistance: 14, saturationVoltage: 0.25, earlyVoltage: 70, onResistance: 2.0, offResistance: 1e9, maxVoltage: 60, maxCurrent: 0.6, maxPower: 0.4, transitionFreqHz: 200e6, package: "TO-18" },
  },
  {
    id: "PN2907A",
    title: "PN2907A",
    manufacturer: "onsemi / Central Semi",
    package: "TO-92",
    description: "Універсальний PNP-ключ у корпусі TO-92 (60 В, 600 мА, β ≈ 150)",
    parameters: { beta: 150, baseEmitterVoltage: 0.67, baseResistance: 15, saturationVoltage: 0.25, earlyVoltage: 70, onResistance: 2.0, offResistance: 1e9, maxVoltage: 60, maxCurrent: 0.6, maxPower: 0.625, transitionFreqHz: 200e6, package: "TO-92" },
  },
  {
    id: "BC556B",
    title: "BC556B",
    manufacturer: "Nexperia / onsemi",
    package: "TO-92",
    description: "Підвищеновольтний PNP, пара до BC546B (65 В, 100 мА, β ≈ 290)",
    parameters: { beta: 290, baseEmitterVoltage: 0.65, baseResistance: 22, saturationVoltage: 0.2, earlyVoltage: 80, onResistance: 8, offResistance: 1e9, maxVoltage: 65, maxCurrent: 0.1, maxPower: 0.5, transitionFreqHz: 150e6, package: "TO-92" },
  },
  {
    id: "BC557B",
    title: "BC557B",
    manufacturer: "Nexperia / onsemi",
    package: "TO-92",
    description: "Популярний малосигнальний PNP, пара до BC547B (45 В, 100 мА, β ≈ 290)",
    parameters: { beta: 290, baseEmitterVoltage: 0.65, baseResistance: 22, saturationVoltage: 0.2, earlyVoltage: 75, onResistance: 8, offResistance: 1e9, maxVoltage: 45, maxCurrent: 0.1, maxPower: 0.5, transitionFreqHz: 150e6, package: "TO-92" },
  },
  {
    id: "BC558B",
    title: "BC558B",
    manufacturer: "Nexperia / onsemi",
    package: "TO-92",
    description: "Малосигнальний PNP загального призначення (30 В, 100 мА, β ≈ 290)",
    parameters: { beta: 290, baseEmitterVoltage: 0.65, baseResistance: 22, saturationVoltage: 0.2, earlyVoltage: 70, onResistance: 8, offResistance: 1e9, maxVoltage: 30, maxCurrent: 0.1, maxPower: 0.5, transitionFreqHz: 150e6, package: "TO-92" },
  },
  {
    id: "BC559C",
    title: "BC559C",
    manufacturer: "Nexperia / onsemi",
    package: "TO-92",
    description: "Малошумний аудіо PNP із високим підсиленням (30 В, 100 мА, β ≈ 520)",
    parameters: { beta: 520, baseEmitterVoltage: 0.65, baseResistance: 25, saturationVoltage: 0.2, earlyVoltage: 70, onResistance: 10, offResistance: 1e9, maxVoltage: 30, maxCurrent: 0.1, maxPower: 0.5, transitionFreqHz: 150e6, package: "TO-92" },
  },
  {
    id: "BC560C",
    title: "BC560C",
    manufacturer: "Nexperia / onsemi",
    package: "TO-92",
    description: "Малошумний аудіо PNP 45 В, пара до BC550C (45 В, 100 мА, β ≈ 520)",
    parameters: { beta: 520, baseEmitterVoltage: 0.65, baseResistance: 25, saturationVoltage: 0.2, earlyVoltage: 75, onResistance: 10, offResistance: 1e9, maxVoltage: 45, maxCurrent: 0.1, maxPower: 0.5, transitionFreqHz: 150e6, package: "TO-92" },
  },
  {
    id: "BC327-40",
    title: "BC327-40",
    manufacturer: "onsemi / Nexperia",
    package: "TO-92",
    description: "Сильнострумовий TO-92 PNP-ключ, пара до BC337-40 (45 В, 800 мА, β ≈ 400)",
    parameters: { beta: 400, baseEmitterVoltage: 0.67, baseResistance: 12, saturationVoltage: 0.3, earlyVoltage: 65, onResistance: 1.0, offResistance: 1e9, maxVoltage: 45, maxCurrent: 0.8, maxPower: 0.625, transitionFreqHz: 100e6, package: "TO-92" },
  },
  {
    id: "2N4403",
    title: "2N4403",
    manufacturer: "JEDEC / onsemi",
    package: "TO-92",
    description: "Ключовий PNP середнього струму, пара до 2N4401 (40 В, 600 мА)",
    parameters: { beta: 150, baseEmitterVoltage: 0.67, baseResistance: 14, saturationVoltage: 0.25, earlyVoltage: 70, onResistance: 1.5, offResistance: 1e9, maxVoltage: 40, maxCurrent: 0.6, maxPower: 0.625, transitionFreqHz: 200e6, package: "TO-92" },
  },
  {
    id: "S8550",
    title: "S8550",
    manufacturer: "onsemi / CJ",
    package: "TO-92",
    description: "Поширений PNP середньої потужності, пара до S8050 (25 В, 700 мА)",
    parameters: { beta: 180, baseEmitterVoltage: 0.68, baseResistance: 12, saturationVoltage: 0.25, earlyVoltage: 65, onResistance: 1.2, offResistance: 1e9, maxVoltage: 25, maxCurrent: 0.7, maxPower: 0.625, transitionFreqHz: 150e6, package: "TO-92" },
  },
  {
    id: "SS9012",
    title: "SS9012",
    manufacturer: "onsemi",
    package: "TO-92",
    description: "Підсилювальний і ключовий PNP, пара до SS9013 (25 В, 500 мА)",
    parameters: { beta: 160, baseEmitterVoltage: 0.67, baseResistance: 15, saturationVoltage: 0.25, earlyVoltage: 70, onResistance: 1.6, offResistance: 1e9, maxVoltage: 25, maxCurrent: 0.5, maxPower: 0.625, transitionFreqHz: 150e6, package: "TO-92" },
  },
  {
    id: "2SA1015",
    title: "2SA1015",
    manufacturer: "Toshiba / сумісні",
    package: "TO-92",
    description: "Класичний аудіо PNP, пара до 2SC1815 (50 В, 150 мА, β ≈ 200)",
    parameters: { beta: 200, baseEmitterVoltage: 0.65, baseResistance: 20, saturationVoltage: 0.2, earlyVoltage: 80, onResistance: 6, offResistance: 1e9, maxVoltage: 50, maxCurrent: 0.15, maxPower: 0.4, transitionFreqHz: 80e6, package: "TO-92" },
  },
  {
    id: "2N5401",
    title: "2N5401",
    manufacturer: "JEDEC / onsemi",
    package: "TO-92",
    description: "Високовольтний малосигнальний PNP, пара до 2N5551 (150 В, 600 мА)",
    parameters: { beta: 120, baseEmitterVoltage: 0.68, baseResistance: 18, saturationVoltage: 0.25, earlyVoltage: 110, onResistance: 2.5, offResistance: 1e9, maxVoltage: 150, maxCurrent: 0.6, maxPower: 0.625, transitionFreqHz: 100e6, package: "TO-92" },
  },
  {
    id: "MPSA92",
    title: "MPSA92",
    manufacturer: "onsemi / Central Semi",
    package: "TO-92",
    description: "Високовольтний PNP 300 В, пара до MPSA42 (300 В, 500 мА)",
    parameters: { beta: 80, baseEmitterVoltage: 0.68, baseResistance: 20, saturationVoltage: 0.4, earlyVoltage: 140, onResistance: 4.0, offResistance: 1e9, maxVoltage: 300, maxCurrent: 0.5, maxPower: 0.625, transitionFreqHz: 50e6, package: "TO-92" },
  },
  {
    id: "BD140",
    title: "BD140",
    manufacturer: "STMicroelectronics / onsemi",
    package: "TO-126",
    description: "Транзистор середньої потужності PNP, пара до BD139 (80 В, 1.5 А)",
    parameters: { beta: 100, baseEmitterVoltage: 0.7, baseResistance: 10, saturationVoltage: 0.35, earlyVoltage: 75, onResistance: 0.8, offResistance: 1e9, maxVoltage: 80, maxCurrent: 1.5, maxPower: 12.5, transitionFreqHz: 160e6, package: "TO-126" },
  },
  {
    id: "TIP32C",
    title: "TIP32C",
    manufacturer: "STMicroelectronics / onsemi",
    package: "TO-220",
    description: "Силовий PNP середньої потужності, пара до TIP31C (100 В, 3 А, 40 Вт)",
    parameters: { beta: 50, baseEmitterVoltage: 0.75, baseResistance: 8, saturationVoltage: 0.6, earlyVoltage: 65, onResistance: 0.4, offResistance: 1e9, maxVoltage: 100, maxCurrent: 3.0, maxPower: 40.0, transitionFreqHz: 3e6, package: "TO-220" },
  },
  {
    id: "MJ2955",
    title: "MJ2955",
    manufacturer: "onsemi / STMicro",
    package: "TO-3",
    description: "Силовий PNP у корпусі TO-3, пара до 2N3055 (60 В, 15 А, 115 Вт)",
    parameters: { beta: 45, baseEmitterVoltage: 0.85, baseResistance: 5, saturationVoltage: 0.8, earlyVoltage: 60, onResistance: 0.12, offResistance: 1e9, maxVoltage: 60, maxCurrent: 15.0, maxPower: 115.0, transitionFreqHz: 2.5e6, package: "TO-3" },
  },
  {
    id: "TIP125",
    title: "TIP125 (Darlington)",
    manufacturer: "STMicroelectronics / onsemi",
    package: "TO-220",
    description: "Силовий складений PNP Дарлінгтона, пара до TIP120 (60 В, 5 А, β ≈ 1000)",
    parameters: { beta: 1000, baseEmitterVoltage: 1.3, baseResistance: 40, saturationVoltage: 1.0, earlyVoltage: 75, onResistance: 0.5, offResistance: 1e9, maxVoltage: 60, maxCurrent: 5.0, maxPower: 65.0, transitionFreqHz: 4e6, package: "TO-220" },
  },
];

// ============================================================================
// 7. N-CHANNEL ENHANCEMENT MOSFETs (A_NMOS) — 18 parts
// ============================================================================

export const CATALOG_NMOS_MODELS: CatalogDeviceModel[] = [
  {
    id: "GENERIC_NMOS",
    title: "Generic N-MOSFET",
    manufacturer: "Standard",
    package: "GENERIC",
    description: "Навчальна порогова модель N-MOSFET (30 В, 1 А, Vth = 2 В)",
    parameters: { thresholdVoltage: 2.0, gateDriveVoltage: 10.0, onResistance: 0.1, offResistance: 1e9, transconductance: 2.0, channelLengthModulation: 0.01, bodyDiodeForwardVoltage: 0.75, maxVoltage: 30, maxCurrent: 1.0, maxPower: 2.0, package: "GENERIC" },
  },
  {
    id: "2N7000",
    title: "2N7000",
    manufacturer: "JEDEC / onsemi / Vishay",
    package: "TO-92",
    description: "Популярний малосигнальний N-MOSFET (60 В, 200 мА, RDS(on) ≈ 2.5 Ом)",
    parameters: { thresholdVoltage: 2.1, gateDriveVoltage: 10.0, onResistance: 2.5, offResistance: 1e9, transconductance: 0.32, channelLengthModulation: 0.015, bodyDiodeForwardVoltage: 0.85, maxVoltage: 60, maxCurrent: 0.2, maxPower: 0.4, package: "TO-92" },
  },
  {
    id: "2N7002",
    title: "2N7002",
    manufacturer: "Nexperia / onsemi / Vishay",
    package: "SOT-23",
    description: "SMD-аналог 2N7000 для цифрових ключів і узгодження рівнів (60 В, 300 мА)",
    parameters: { thresholdVoltage: 2.0, gateDriveVoltage: 10.0, onResistance: 2.0, offResistance: 1e9, transconductance: 0.32, channelLengthModulation: 0.015, bodyDiodeForwardVoltage: 0.85, maxVoltage: 60, maxCurrent: 0.3, maxPower: 0.3, package: "SOT-23" },
  },
  {
    id: "BS170",
    title: "BS170",
    manufacturer: "onsemi / Vishay",
    package: "TO-92",
    description: "Малосигнальний N-MOSFET із підвищеним струмом (60 В, 500 мА)",
    parameters: { thresholdVoltage: 2.1, gateDriveVoltage: 10.0, onResistance: 1.8, offResistance: 1e9, transconductance: 0.32, channelLengthModulation: 0.015, bodyDiodeForwardVoltage: 0.85, maxVoltage: 60, maxCurrent: 0.5, maxPower: 0.83, package: "TO-92" },
  },
  {
    id: "BSS138",
    title: "BSS138",
    manufacturer: "onsemi / Infineon / Nexperia",
    package: "SOT-23",
    description: "Logic-level SMD N-MOSFET для I2C-конвертерів рівнів (50 В, 220 мА)",
    parameters: { thresholdVoltage: 1.3, gateDriveVoltage: 4.5, onResistance: 3.5, offResistance: 1e9, transconductance: 0.3, channelLengthModulation: 0.015, bodyDiodeForwardVoltage: 0.8, maxVoltage: 50, maxCurrent: 0.22, maxPower: 0.36, package: "SOT-23" },
  },
  {
    id: "AO3400A",
    title: "AO3400A",
    manufacturer: "Alpha & Omega Semi",
    package: "SOT-23",
    description: "Низьковольтний logic-level SMD N-MOSFET (30 В, 5.7 А, 32 мОм)",
    parameters: { thresholdVoltage: 1.05, gateDriveVoltage: 4.5, onResistance: 0.032, offResistance: 1e9, transconductance: 15.0, channelLengthModulation: 0.01, bodyDiodeForwardVoltage: 0.75, maxVoltage: 30, maxCurrent: 5.7, maxPower: 1.4, package: "SOT-23" },
  },
  {
    id: "SI2302",
    title: "SI2302",
    manufacturer: "Vishay",
    package: "SOT-23",
    description: "Компактний 2.5 В logic-level N-MOSFET (20 В, 2.8 А, 57 мОм)",
    parameters: { thresholdVoltage: 0.85, gateDriveVoltage: 4.5, onResistance: 0.057, offResistance: 1e9, transconductance: 8.0, channelLengthModulation: 0.01, bodyDiodeForwardVoltage: 0.75, maxVoltage: 20, maxCurrent: 2.8, maxPower: 0.8, package: "SOT-23" },
  },
  {
    id: "IRLZ44N",
    title: "IRLZ44N",
    manufacturer: "Infineon (IR)",
    package: "TO-220",
    description: "Силовий logic-level N-MOSFET для 5 В МК (55 В, 47 А, 22 мОм)",
    parameters: { thresholdVoltage: 1.5, gateDriveVoltage: 5.0, onResistance: 0.022, offResistance: 1e9, transconductance: 21.0, channelLengthModulation: 0.01, bodyDiodeForwardVoltage: 0.9, maxVoltage: 55, maxCurrent: 47.0, maxPower: 110.0, package: "TO-220" },
  },
  {
    id: "IRFZ44N",
    title: "IRFZ44N",
    manufacturer: "Infineon (IR)",
    package: "TO-220",
    description: "Класичний силовий N-MOSFET 10 В затвора (55 В, 49 А, 17.5 мОм)",
    parameters: { thresholdVoltage: 3.0, gateDriveVoltage: 10.0, onResistance: 0.0175, offResistance: 1e9, transconductance: 19.0, channelLengthModulation: 0.01, bodyDiodeForwardVoltage: 0.9, maxVoltage: 55, maxCurrent: 49.0, maxPower: 94.0, package: "TO-220" },
  },
  {
    id: "IRF530N",
    title: "IRF530N",
    manufacturer: "Infineon (IR)",
    package: "TO-220",
    description: "Силовий 100 В N-MOSFET середнього струму (100 В, 17 А, 90 мОм)",
    parameters: { thresholdVoltage: 3.0, gateDriveVoltage: 10.0, onResistance: 0.09, offResistance: 1e9, transconductance: 12.0, channelLengthModulation: 0.01, bodyDiodeForwardVoltage: 0.9, maxVoltage: 100, maxCurrent: 17.0, maxPower: 70.0, package: "TO-220" },
  },
  {
    id: "IRF540N",
    title: "IRF540N",
    manufacturer: "Infineon (IR)",
    package: "TO-220",
    description: "Силовий 100-вольтовий N-MOSFET (100 В, 33 А, 44 мОм)",
    parameters: { thresholdVoltage: 3.0, gateDriveVoltage: 10.0, onResistance: 0.044, offResistance: 1e9, transconductance: 21.0, channelLengthModulation: 0.01, bodyDiodeForwardVoltage: 0.9, maxVoltage: 100, maxCurrent: 33.0, maxPower: 130.0, package: "TO-220" },
  },
  {
    id: "IRF3205",
    title: "IRF3205",
    manufacturer: "Infineon (IR)",
    package: "TO-220",
    description: "Ультранизькоомний силовий N-MOSFET для інверторів (55 В, 110 А, 8 мОм)",
    parameters: { thresholdVoltage: 3.0, gateDriveVoltage: 10.0, onResistance: 0.008, offResistance: 1e9, transconductance: 44.0, channelLengthModulation: 0.01, bodyDiodeForwardVoltage: 0.9, maxVoltage: 55, maxCurrent: 110.0, maxPower: 200.0, package: "TO-220" },
  },
  {
    id: "FQP30N06L",
    title: "FQP30N06L",
    manufacturer: "onsemi (Fairchild)",
    package: "TO-220",
    description: "Logic-level силовий N-MOSFET 60 В (60 В, 32 А, 35 мОм)",
    parameters: { thresholdVoltage: 1.7, gateDriveVoltage: 5.0, onResistance: 0.035, offResistance: 1e9, transconductance: 20.0, channelLengthModulation: 0.01, bodyDiodeForwardVoltage: 0.9, maxVoltage: 60, maxCurrent: 32.0, maxPower: 79.0, package: "TO-220" },
  },
  {
    id: "STP55NF06",
    title: "STP55NF06",
    manufacturer: "STMicroelectronics",
    package: "TO-220",
    description: "Силовий STripFET N-MOSFET (60 В, 50 А, 18 мОм)",
    parameters: { thresholdVoltage: 3.0, gateDriveVoltage: 10.0, onResistance: 0.018, offResistance: 1e9, transconductance: 20.0, channelLengthModulation: 0.01, bodyDiodeForwardVoltage: 0.9, maxVoltage: 60, maxCurrent: 50.0, maxPower: 110.0, package: "TO-220" },
  },
  {
    id: "IRL540N",
    title: "IRL540N",
    manufacturer: "Infineon (IR)",
    package: "TO-220",
    description: "Logic-level 100 В силовий N-MOSFET (100 В, 36 А, 44 мОм)",
    parameters: { thresholdVoltage: 1.5, gateDriveVoltage: 5.0, onResistance: 0.044, offResistance: 1e9, transconductance: 21.0, channelLengthModulation: 0.01, bodyDiodeForwardVoltage: 0.9, maxVoltage: 100, maxCurrent: 36.0, maxPower: 140.0, package: "TO-220" },
  },
  {
    id: "IRF840",
    title: "IRF840",
    manufacturer: "Vishay / Infineon",
    package: "TO-220",
    description: "Високовольтний силовий N-MOSFET для мережевих ІБЖ (500 В, 8 А, 0.85 Ом)",
    parameters: { thresholdVoltage: 3.0, gateDriveVoltage: 10.0, onResistance: 0.85, offResistance: 1e9, transconductance: 4.9, channelLengthModulation: 0.008, bodyDiodeForwardVoltage: 1.0, maxVoltage: 500, maxCurrent: 8.0, maxPower: 125.0, package: "TO-220" },
  },
  {
    id: "IRF740",
    title: "IRF740",
    manufacturer: "Vishay / Infineon",
    package: "TO-220",
    description: "Високовольтний силовий N-MOSFET 400 В (400 В, 10 А, 0.55 Ом)",
    parameters: { thresholdVoltage: 3.0, gateDriveVoltage: 10.0, onResistance: 0.55, offResistance: 1e9, transconductance: 5.8, channelLengthModulation: 0.008, bodyDiodeForwardVoltage: 1.0, maxVoltage: 400, maxCurrent: 10.0, maxPower: 125.0, package: "TO-220" },
  },
  {
    id: "IRLB8721",
    title: "IRLB8721",
    manufacturer: "Infineon (IR)",
    package: "TO-220",
    description: "Наднизькоомний logic-level N-MOSFET для PWM (30 В, 62 А, 8.7 мОм)",
    parameters: { thresholdVoltage: 1.8, gateDriveVoltage: 4.5, onResistance: 0.0087, offResistance: 1e9, transconductance: 41.0, channelLengthModulation: 0.01, bodyDiodeForwardVoltage: 0.85, maxVoltage: 30, maxCurrent: 62.0, maxPower: 65.0, package: "TO-220" },
  },
];

// ============================================================================
// 8. P-CHANNEL ENHANCEMENT MOSFETs (A_PMOS) — 14 parts
// ============================================================================

export const CATALOG_PMOS_MODELS: CatalogDeviceModel[] = [
  {
    id: "GENERIC_PMOS",
    title: "Generic P-MOSFET",
    manufacturer: "Standard",
    package: "GENERIC",
    description: "Навчальна порогова модель P-MOSFET (-30 В, -1 А, Vth = -2 В)",
    parameters: { thresholdVoltage: -2.0, gateDriveVoltage: 10.0, onResistance: 0.1, offResistance: 1e9, transconductance: 2.0, channelLengthModulation: 0.01, bodyDiodeForwardVoltage: 0.75, maxVoltage: -30, maxCurrent: -1.0, maxPower: 2.0, package: "GENERIC" },
  },
  {
    id: "BS250",
    title: "BS250",
    manufacturer: "Vishay / onsemi",
    package: "TO-92",
    description: "Малосигнальний P-MOSFET, комплементарний до BS170 (-45 В, -180 мА)",
    parameters: { thresholdVoltage: -2.1, gateDriveVoltage: 10.0, onResistance: 14.0, offResistance: 1e9, transconductance: 0.15, channelLengthModulation: 0.015, bodyDiodeForwardVoltage: 0.85, maxVoltage: -45, maxCurrent: -0.18, maxPower: 0.83, package: "TO-92" },
  },
  {
    id: "BSS84",
    title: "BSS84",
    manufacturer: "Nexperia / onsemi / Infineon",
    package: "SOT-23",
    description: "Малосигнальний SMD P-MOSFET, пара до BSS138 (-50 В, -130 мА)",
    parameters: { thresholdVoltage: -1.7, gateDriveVoltage: 10.0, onResistance: 10.0, offResistance: 1e9, transconductance: 0.18, channelLengthModulation: 0.015, bodyDiodeForwardVoltage: 0.85, maxVoltage: -50, maxCurrent: -0.13, maxPower: 0.36, package: "SOT-23" },
  },
  {
    id: "AO3401A",
    title: "AO3401A",
    manufacturer: "Alpha & Omega Semi",
    package: "SOT-23",
    description: "Низьковольтний logic-level P-MOSFET для верхніх ключів (-30 В, -4 А, 50 мОм)",
    parameters: { thresholdVoltage: -1.0, gateDriveVoltage: 4.5, onResistance: 0.05, offResistance: 1e9, transconductance: 10.0, channelLengthModulation: 0.01, bodyDiodeForwardVoltage: 0.75, maxVoltage: -30, maxCurrent: -4.0, maxPower: 1.4, package: "SOT-23" },
  },
  {
    id: "SI2301",
    title: "SI2301",
    manufacturer: "Vishay",
    package: "SOT-23",
    description: "Компактний SMD P-MOSFET для живлення модулів (-20 В, -2.3 А, 110 мОм)",
    parameters: { thresholdVoltage: -0.8, gateDriveVoltage: 4.5, onResistance: 0.11, offResistance: 1e9, transconductance: 6.0, channelLengthModulation: 0.01, bodyDiodeForwardVoltage: 0.75, maxVoltage: -20, maxCurrent: -2.3, maxPower: 0.8, package: "SOT-23" },
  },
  {
    id: "IRF9540N",
    title: "IRF9540N",
    manufacturer: "Infineon (IR)",
    package: "TO-220",
    description: "Силовий 100 В P-MOSFET, пара до IRF540N (-100 В, -23 А, 117 мОм)",
    parameters: { thresholdVoltage: -3.0, gateDriveVoltage: 10.0, onResistance: 0.117, offResistance: 1e9, transconductance: 10.0, channelLengthModulation: 0.01, bodyDiodeForwardVoltage: 0.9, maxVoltage: -100, maxCurrent: -23.0, maxPower: 140.0, package: "TO-220" },
  },
  {
    id: "IRF9530",
    title: "IRF9530",
    manufacturer: "Vishay / Infineon",
    package: "TO-220",
    description: "Силовий 100 В P-MOSFET середнього струму (-100 В, -12 А, 300 мОм)",
    parameters: { thresholdVoltage: -3.0, gateDriveVoltage: 10.0, onResistance: 0.3, offResistance: 1e9, transconductance: 5.1, channelLengthModulation: 0.01, bodyDiodeForwardVoltage: 0.9, maxVoltage: -100, maxCurrent: -12.0, maxPower: 88.0, package: "TO-220" },
  },
  {
    id: "IRF4905",
    title: "IRF4905",
    manufacturer: "Infineon (IR)",
    package: "TO-220",
    description: "Низькоомний силовий P-MOSFET для верхніх ключів (-55 В, -74 А, 20 мОм)",
    parameters: { thresholdVoltage: -3.0, gateDriveVoltage: 10.0, onResistance: 0.02, offResistance: 1e9, transconductance: 21.0, channelLengthModulation: 0.01, bodyDiodeForwardVoltage: 0.9, maxVoltage: -55, maxCurrent: -74.0, maxPower: 200.0, package: "TO-220" },
  },
  {
    id: "FQP27P06",
    title: "FQP27P06",
    manufacturer: "onsemi (Fairchild)",
    package: "TO-220",
    description: "Силовий P-MOSFET 60 В (-60 В, -27 А, 70 мОм)",
    parameters: { thresholdVoltage: -2.8, gateDriveVoltage: 10.0, onResistance: 0.07, offResistance: 1e9, transconductance: 12.0, channelLengthModulation: 0.01, bodyDiodeForwardVoltage: 0.9, maxVoltage: -60, maxCurrent: -27.0, maxPower: 120.0, package: "TO-220" },
  },
  {
    id: "FQP47P06",
    title: "FQP47P06",
    manufacturer: "onsemi (Fairchild)",
    package: "TO-220",
    description: "Потужний низькоомний P-MOSFET 60 В (-60 В, -47 А, 26 мОм)",
    parameters: { thresholdVoltage: -2.8, gateDriveVoltage: 10.0, onResistance: 0.026, offResistance: 1e9, transconductance: 21.0, channelLengthModulation: 0.01, bodyDiodeForwardVoltage: 0.9, maxVoltage: -60, maxCurrent: -47.0, maxPower: 160.0, package: "TO-220" },
  },
  {
    id: "NDP6020P",
    title: "NDP6020P",
    manufacturer: "onsemi (Fairchild)",
    package: "TO-220",
    description: "Низькопороговий logic-level силовий P-MOSFET (-20 В, -24 А, 50 мОм)",
    parameters: { thresholdVoltage: -0.7, gateDriveVoltage: 4.5, onResistance: 0.05, offResistance: 1e9, transconductance: 18.0, channelLengthModulation: 0.01, bodyDiodeForwardVoltage: 0.8, maxVoltage: -20, maxCurrent: -24.0, maxPower: 60.0, package: "TO-220" },
  },
  {
    id: "VP2106",
    title: "VP2106",
    manufacturer: "Microchip (Supertex)",
    package: "TO-92",
    description: "Малосигнальний вертикальний P-MOSFET (-60 В, -250 мА, 12 Ом)",
    parameters: { thresholdVoltage: -2.5, gateDriveVoltage: 10.0, onResistance: 12.0, offResistance: 1e9, transconductance: 0.15, channelLengthModulation: 0.015, bodyDiodeForwardVoltage: 0.85, maxVoltage: -60, maxCurrent: -0.25, maxPower: 1.0, package: "TO-92" },
  },
  {
    id: "IRF9640",
    title: "IRF9640",
    manufacturer: "Vishay / Infineon",
    package: "TO-220",
    description: "Високовольтний силовий P-MOSFET 200 В (-200 В, -11 А, 0.5 Ом)",
    parameters: { thresholdVoltage: -3.0, gateDriveVoltage: 10.0, onResistance: 0.5, offResistance: 1e9, transconductance: 4.1, channelLengthModulation: 0.008, bodyDiodeForwardVoltage: 0.95, maxVoltage: -200, maxCurrent: -11.0, maxPower: 125.0, package: "TO-220" },
  },
  {
    id: "SI2305",
    title: "SI2305",
    manufacturer: "Vishay",
    package: "SOT-23",
    description: "Ультранизькопороговий 1.8 В P-MOSFET для Li-Ion (-8 В, -4.1 А, 52 мОм)",
    parameters: { thresholdVoltage: -0.65, gateDriveVoltage: 2.5, onResistance: 0.052, offResistance: 1e9, transconductance: 12.0, channelLengthModulation: 0.01, bodyDiodeForwardVoltage: 0.75, maxVoltage: -8, maxCurrent: -4.1, maxPower: 1.25, package: "SOT-23" },
  },
];

// ============================================================================
// 9. N-CHANNEL JFETs (A_NJFET) — 10 parts
// ============================================================================

export const CATALOG_NJFET_MODELS: CatalogDeviceModel[] = [
  {
    id: "GENERIC_NJFET",
    title: "Generic N-JFET",
    manufacturer: "Standard",
    package: "GENERIC",
    description: "Навчальна модель N-JFET (Vp = -3 В, RDS(on) = 100 Ом)",
    parameters: { cutoffVoltage: -3.0, onResistance: 100, offResistance: 1e9, idss: 0.01, transconductance: 0.005, maxVoltage: 25, maxCurrent: 0.01, package: "GENERIC" },
  },
  {
    id: "2N5457",
    title: "2N5457",
    manufacturer: "JEDEC / onsemi",
    package: "TO-92",
    description: "Класичний малосигнальний N-JFET для аудіо та ключів (Vp ≈ -3 В, IDSS ≈ 3 мА)",
    parameters: { cutoffVoltage: -3.0, onResistance: 200, offResistance: 1e9, idss: 0.003, transconductance: 0.003, maxVoltage: 25, maxCurrent: 0.005, package: "TO-92" },
  },
  {
    id: "2N5458",
    title: "2N5458",
    manufacturer: "JEDEC / onsemi",
    package: "TO-92",
    description: "Універсальний N-JFET середнього струму (Vp ≈ -4 В, IDSS ≈ 6 мА)",
    parameters: { cutoffVoltage: -4.0, onResistance: 150, offResistance: 1e9, idss: 0.006, transconductance: 0.004, maxVoltage: 25, maxCurrent: 0.009, package: "TO-92" },
  },
  {
    id: "2N5485",
    title: "2N5485",
    manufacturer: "JEDEC / onsemi",
    package: "TO-92",
    description: "ВЧ N-JFET підсилювач до 400 МГц (Vp ≈ -2.5 В, IDSS ≈ 7 мА)",
    parameters: { cutoffVoltage: -2.5, onResistance: 100, offResistance: 1e9, idss: 0.007, transconductance: 0.005, maxVoltage: 25, maxCurrent: 0.01, package: "TO-92" },
  },
  {
    id: "J201",
    title: "J201",
    manufacturer: "onsemi / InterFET",
    package: "TO-92",
    description: "Малострумовий N-JFET для гітарних і високоомних преампів (Vp ≈ -0.8 В)",
    parameters: { cutoffVoltage: -0.8, onResistance: 500, offResistance: 1e9, idss: 0.0006, transconductance: 0.001, maxVoltage: 40, maxCurrent: 0.001, package: "TO-92" },
  },
  {
    id: "J113",
    title: "J113",
    manufacturer: "onsemi / Vishay",
    package: "TO-92",
    description: "Низькоомний N-JFET для аналогових ключів і чоперів (RDS(on) ≈ 30 Ом)",
    parameters: { cutoffVoltage: -1.5, onResistance: 30, offResistance: 1e9, idss: 0.015, transconductance: 0.01, maxVoltage: 35, maxCurrent: 0.05, package: "TO-92" },
  },
  {
    id: "MPF102",
    title: "MPF102",
    manufacturer: "onsemi / Motorola",
    package: "TO-92",
    description: "Класичний ВЧ та аудіо N-JFET (Vp ≈ -4 В, IDSS ≈ 10 мА)",
    parameters: { cutoffVoltage: -4.0, onResistance: 180, offResistance: 1e9, idss: 0.01, transconductance: 0.005, maxVoltage: 25, maxCurrent: 0.02, package: "TO-92" },
  },
  {
    id: "BF245A",
    title: "BF245A",
    manufacturer: "Nexperia / onsemi",
    package: "TO-92",
    description: "Малошумний європейський N-JFET групи A (Vp ≈ -2 В, IDSS ≈ 4 мА)",
    parameters: { cutoffVoltage: -2.0, onResistance: 250, offResistance: 1e9, idss: 0.004, transconductance: 0.0035, maxVoltage: 30, maxCurrent: 0.0065, package: "TO-92" },
  },
  {
    id: "BF245B",
    title: "BF245B",
    manufacturer: "Nexperia / onsemi",
    package: "TO-92",
    description: "Малошумний N-JFET групи B для ВЧ і буферів (Vp ≈ -3.5 В, IDSS ≈ 10 мА)",
    parameters: { cutoffVoltage: -3.5, onResistance: 130, offResistance: 1e9, idss: 0.01, transconductance: 0.005, maxVoltage: 30, maxCurrent: 0.015, package: "TO-92" },
  },
  {
    id: "2SK170",
    title: "2SK170",
    manufacturer: "Toshiba / Linear Systems",
    package: "TO-92",
    description: "Надмалошумний аудіо N-JFET з високою крутизною (gfs ≈ 22 мСм, Vp ≈ -0.6 В)",
    parameters: { cutoffVoltage: -0.6, onResistance: 60, offResistance: 1e9, idss: 0.006, transconductance: 0.022, maxVoltage: 40, maxCurrent: 0.02, package: "TO-92" },
  },
];

// ============================================================================
// 10. P-CHANNEL JFETs (A_PJFET) — 8 parts
// ============================================================================

export const CATALOG_PJFET_MODELS: CatalogDeviceModel[] = [
  {
    id: "GENERIC_PJFET",
    title: "Generic P-JFET",
    manufacturer: "Standard",
    package: "GENERIC",
    description: "Навчальна модель P-JFET (Vp = 3 В, RDS(on) = 100 Ом)",
    parameters: { cutoffVoltage: 3.0, onResistance: 100, offResistance: 1e9, idss: -0.01, transconductance: 0.005, maxVoltage: -25, maxCurrent: -0.01, package: "GENERIC" },
  },
  {
    id: "2N5460",
    title: "2N5460",
    manufacturer: "JEDEC / onsemi",
    package: "TO-92",
    description: "Малосигнальний P-JFET, комплементарний до 2N5457 (Vp ≈ 3 В, -40 В)",
    parameters: { cutoffVoltage: 3.0, onResistance: 350, offResistance: 1e9, idss: -0.003, transconductance: 0.002, maxVoltage: -40, maxCurrent: -0.005, package: "TO-92" },
  },
  {
    id: "2N5461",
    title: "2N5461",
    manufacturer: "JEDEC / onsemi",
    package: "TO-92",
    description: "Підсилювальний P-JFET середнього струму (Vp ≈ 4 В, IDSS ≈ -5 мА)",
    parameters: { cutoffVoltage: 4.0, onResistance: 250, offResistance: 1e9, idss: -0.005, transconductance: 0.003, maxVoltage: -40, maxCurrent: -0.009, package: "TO-92" },
  },
  {
    id: "J175",
    title: "J175",
    manufacturer: "onsemi / Vishay",
    package: "TO-92",
    description: "Низькоомний P-JFET для аналогових ключів (Vp ≈ 5 В, RDS(on) ≈ 35 Ом)",
    parameters: { cutoffVoltage: 5.0, onResistance: 35, offResistance: 1e9, idss: -0.02, transconductance: 0.01, maxVoltage: -30, maxCurrent: -0.05, package: "TO-92" },
  },
  {
    id: "J176",
    title: "J176",
    manufacturer: "onsemi / Vishay",
    package: "TO-92",
    description: "P-JFET середнього струму для ключів і підсилювачів (Vp ≈ 3 В, 65 Ом)",
    parameters: { cutoffVoltage: 3.0, onResistance: 65, offResistance: 1e9, idss: -0.012, transconductance: 0.006, maxVoltage: -30, maxCurrent: -0.04, package: "TO-92" },
  },
  {
    id: "J177",
    title: "J177",
    manufacturer: "onsemi / Vishay",
    package: "TO-92",
    description: "Універсальний P-JFET із низьким порогом відсічення (Vp ≈ 1.8 В)",
    parameters: { cutoffVoltage: 1.8, onResistance: 120, offResistance: 1e9, idss: -0.005, transconductance: 0.0035, maxVoltage: -30, maxCurrent: -0.02, package: "TO-92" },
  },
  {
    id: "MMBFJ177",
    title: "MMBFJ177",
    manufacturer: "onsemi",
    package: "SOT-23",
    description: "SMD-версія універсального P-JFET J177 (Vp ≈ 1.8 В, SOT-23)",
    parameters: { cutoffVoltage: 1.8, onResistance: 120, offResistance: 1e9, idss: -0.005, transconductance: 0.0035, maxVoltage: -30, maxCurrent: -0.02, package: "SOT-23" },
  },
  {
    id: "2SJ74",
    title: "2SJ74",
    manufacturer: "Toshiba / Linear Systems",
    package: "TO-92",
    description: "Надмалошумний аудіо P-JFET, пара до 2SK170 (gfs ≈ 22 мСм, Vp ≈ 0.6 В)",
    parameters: { cutoffVoltage: 0.6, onResistance: 65, offResistance: 1e9, idss: -0.006, transconductance: 0.022, maxVoltage: -25, maxCurrent: -0.02, package: "TO-92" },
  },
];

// ============================================================================
// 11. OPERATIONAL AMPLIFIERS (A_OP_AMP) — 18 parts
// ============================================================================

export const CATALOG_OP_AMP_MODELS: CatalogDeviceModel[] = [
  {
    id: "IDEAL_OPAMP",
    title: "Ideal Op-Amp",
    manufacturer: "Standard",
    package: "GENERIC",
    description: "Ідеалізований навчальний ОУ (Aol = 1e6, GBW = 100 МГц, rail-to-rail)",
    parameters: { gain: 1_000_000, openLoopGain: 1_000_000, gbwHz: 100e6, slewRate: 1e9, outputResistance: 1, inputResistance: 1e12, maxOutputCurrent: 0.1, railHeadroom: 0.05, supplyPos: 15, supplyNeg: -15, positiveRail: 15, negativeRail: -15, inputOffsetVoltage: 0, package: "GENERIC" },
  },
  {
    id: "LM741",
    title: "LM741",
    manufacturer: "Texas Instruments / onsemi",
    package: "DIP-8",
    description: "Класичний біполярний ОУ (GBW 1 МГц, SR 0.5 В/мкс, ±15 В)",
    parameters: { gain: 200_000, openLoopGain: 200_000, gbwHz: 1.0e6, slewRate: 0.5e6, outputResistance: 75, inputResistance: 2e6, maxOutputCurrent: 0.025, railHeadroom: 2.0, supplyPos: 15, supplyNeg: -15, positiveRail: 15, negativeRail: -15, inputOffsetVoltage: 0.001, package: "DIP-8" },
  },
  {
    id: "LM358",
    title: "LM358",
    manufacturer: "Texas Instruments / STMicro",
    package: "DIP-8",
    description: "Здвоєний однополярний малопотужний ОУ (GBW 1 МГц, SR 0.3 В/мкс)",
    parameters: { gain: 100_000, openLoopGain: 100_000, gbwHz: 1.0e6, slewRate: 0.3e6, outputResistance: 50, inputResistance: 2e6, maxOutputCurrent: 0.04, railHeadroom: 1.5, supplyPos: 12, supplyNeg: 0, positiveRail: 12, negativeRail: 0, inputOffsetVoltage: 0.002, package: "DIP-8" },
  },
  {
    id: "LM324",
    title: "LM324",
    manufacturer: "Texas Instruments / STMicro",
    package: "DIP-14",
    description: "Чотириканальний однополярний ОУ (GBW 1.2 МГц, SR 0.5 В/мкс)",
    parameters: { gain: 100_000, openLoopGain: 100_000, gbwHz: 1.2e6, slewRate: 0.5e6, outputResistance: 50, inputResistance: 2e6, maxOutputCurrent: 0.04, railHeadroom: 1.5, supplyPos: 12, supplyNeg: 0, positiveRail: 12, negativeRail: 0, inputOffsetVoltage: 0.002, package: "DIP-14" },
  },
  {
    id: "TL071",
    title: "TL071",
    manufacturer: "Texas Instruments / STMicro",
    package: "DIP-8",
    description: "Малошумний одиночний JFET-ОУ для аудіо (GBW 3 МГц, SR 13 В/мкс)",
    parameters: { gain: 200_000, openLoopGain: 200_000, gbwHz: 3.0e6, slewRate: 13.0e6, outputResistance: 125, inputResistance: 1e12, maxOutputCurrent: 0.025, railHeadroom: 1.5, supplyPos: 15, supplyNeg: -15, positiveRail: 15, negativeRail: -15, inputOffsetVoltage: 0.003, package: "DIP-8" },
  },
  {
    id: "TL072",
    title: "TL072",
    manufacturer: "Texas Instruments / STMicro",
    package: "DIP-8",
    description: "Здвоєний малошумний JFET-ОУ для фільтрів і аудіо (GBW 3 МГц, SR 13 В/мкс)",
    parameters: { gain: 200_000, openLoopGain: 200_000, gbwHz: 3.0e6, slewRate: 13.0e6, outputResistance: 125, inputResistance: 1e12, maxOutputCurrent: 0.025, railHeadroom: 1.5, supplyPos: 15, supplyNeg: -15, positiveRail: 15, negativeRail: -15, inputOffsetVoltage: 0.003, package: "DIP-8" },
  },
  {
    id: "TL082",
    title: "TL082",
    manufacturer: "Texas Instruments / STMicro",
    package: "DIP-8",
    description: "Здвоєний JFET-ОУ загального призначення (GBW 3 МГц, SR 13 В/мкс)",
    parameters: { gain: 200_000, openLoopGain: 200_000, gbwHz: 3.0e6, slewRate: 13.0e6, outputResistance: 125, inputResistance: 1e12, maxOutputCurrent: 0.025, railHeadroom: 1.5, supplyPos: 15, supplyNeg: -15, positiveRail: 15, negativeRail: -15, inputOffsetVoltage: 0.003, package: "DIP-8" },
  },
  {
    id: "NE5532",
    title: "NE5532",
    manufacturer: "Texas Instruments / onsemi",
    package: "DIP-8",
    description: "Здвоєний малошумний аудіо ОУ з високим вихідним струмом (GBW 10 МГц, SR 9 В/мкс)",
    parameters: { gain: 100_000, openLoopGain: 100_000, gbwHz: 10.0e6, slewRate: 9.0e6, outputResistance: 30, inputResistance: 300_000, maxOutputCurrent: 0.038, railHeadroom: 2.0, supplyPos: 15, supplyNeg: -15, positiveRail: 15, negativeRail: -15, inputOffsetVoltage: 0.0005, package: "DIP-8" },
  },
  {
    id: "OP07",
    title: "OP07",
    manufacturer: "Analog Devices / TI",
    package: "DIP-8",
    description: "Прецизійний ОУ з ультрамалим зміщенням нуля 30 мкВ (GBW 0.6 МГц)",
    parameters: { gain: 400_000, openLoopGain: 400_000, gbwHz: 0.6e6, slewRate: 0.3e6, outputResistance: 60, inputResistance: 50e6, maxOutputCurrent: 0.025, railHeadroom: 2.0, supplyPos: 15, supplyNeg: -15, positiveRail: 15, negativeRail: -15, inputOffsetVoltage: 0.00003, package: "DIP-8" },
  },
  {
    id: "MCP6002",
    title: "MCP6002",
    manufacturer: "Microchip",
    package: "DIP-8",
    description: "Здвоєний CMOS rail-to-rail ОУ 1.8–6 В для МК/АЦП (GBW 1 МГц, SR 0.6 В/мкс)",
    parameters: { gain: 158_000, openLoopGain: 158_000, gbwHz: 1.0e6, slewRate: 0.6e6, outputResistance: 50, inputResistance: 1e13, maxOutputCurrent: 0.025, railHeadroom: 0.025, supplyPos: 5, supplyNeg: 0, positiveRail: 5, negativeRail: 0, inputOffsetVoltage: 0.0015, package: "DIP-8" },
  },
  {
    id: "OPA2134",
    title: "OPA2134",
    manufacturer: "Texas Instruments (Burr-Brown)",
    package: "DIP-8",
    description: "Високолінійний аудіо FET-ОУ SoundPlus (GBW 8 МГц, SR 20 В/мкс, Aol = 120 дБ)",
    parameters: { gain: 1_000_000, openLoopGain: 1_000_000, gbwHz: 8.0e6, slewRate: 20.0e6, outputResistance: 20, inputResistance: 1e13, maxOutputCurrent: 0.035, railHeadroom: 1.2, supplyPos: 15, supplyNeg: -15, positiveRail: 15, negativeRail: -15, inputOffsetVoltage: 0.0005, package: "DIP-8" },
  },
  {
    id: "AD820",
    title: "AD820",
    manufacturer: "Analog Devices",
    package: "DIP-8",
    description: "Однополярний FET-ОУ з rail-to-rail виходом (GBW 1.8 МГц, SR 3 В/мкс)",
    parameters: { gain: 500_000, openLoopGain: 500_000, gbwHz: 1.8e6, slewRate: 3.0e6, outputResistance: 40, inputResistance: 1e13, maxOutputCurrent: 0.03, railHeadroom: 0.02, supplyPos: 5, supplyNeg: 0, positiveRail: 5, negativeRail: 0, inputOffsetVoltage: 0.0004, package: "DIP-8" },
  },
  {
    id: "AD822",
    title: "AD822",
    manufacturer: "Analog Devices",
    package: "DIP-8",
    description: "Здвоєний FET-ОУ з rail-to-rail виходом (GBW 1.8 МГц, SR 3 В/мкс)",
    parameters: { gain: 500_000, openLoopGain: 500_000, gbwHz: 1.8e6, slewRate: 3.0e6, outputResistance: 40, inputResistance: 1e13, maxOutputCurrent: 0.03, railHeadroom: 0.02, supplyPos: 15, supplyNeg: -15, positiveRail: 15, negativeRail: -15, inputOffsetVoltage: 0.0004, package: "DIP-8" },
  },
  {
    id: "LF356",
    title: "LF356",
    manufacturer: "Texas Instruments (National)",
    package: "DIP-8",
    description: "Широкосмуговий JFET-ОУ для активних фільтрів і інтеграторів (GBW 5 МГц, SR 12 В/мкс)",
    parameters: { gain: 200_000, openLoopGain: 200_000, gbwHz: 5.0e6, slewRate: 12.0e6, outputResistance: 40, inputResistance: 1e12, maxOutputCurrent: 0.025, railHeadroom: 2.0, supplyPos: 15, supplyNeg: -15, positiveRail: 15, negativeRail: -15, inputOffsetVoltage: 0.003, package: "DIP-8" },
  },
  {
    id: "CA3140",
    title: "CA3140",
    manufacturer: "Renesas (Intersil)",
    package: "DIP-8",
    description: "BiMOS ОУ з MOSFET-входом надвисокого опору 1.5 ТОм (GBW 4.5 МГц, SR 9 В/мкс)",
    parameters: { gain: 100_000, openLoopGain: 100_000, gbwHz: 4.5e6, slewRate: 9.0e6, outputResistance: 60, inputResistance: 1.5e12, maxOutputCurrent: 0.04, railHeadroom: 1.5, supplyPos: 15, supplyNeg: -15, positiveRail: 15, negativeRail: -15, inputOffsetVoltage: 0.005, package: "DIP-8" },
  },
  {
    id: "LMV358",
    title: "LMV358",
    manufacturer: "Texas Instruments / onsemi",
    package: "SOIC-8",
    description: "Низьковольтний 2.7–5.5 В rail-to-rail вихідний ОУ (GBW 1 МГц, SR 1 В/мкс)",
    parameters: { gain: 100_000, openLoopGain: 100_000, gbwHz: 1.0e6, slewRate: 1.0e6, outputResistance: 50, inputResistance: 1e12, maxOutputCurrent: 0.03, railHeadroom: 0.03, supplyPos: 3.3, supplyNeg: 0, positiveRail: 3.3, negativeRail: 0, inputOffsetVoltage: 0.0017, package: "SOIC-8" },
  },
  {
    id: "NE5534",
    title: "NE5534",
    manufacturer: "Texas Instruments / onsemi",
    package: "DIP-8",
    description: "Одиночний надмалошумний аудіо ОУ (GBW 10 МГц, SR 13 В/мкс)",
    parameters: { gain: 100_000, openLoopGain: 100_000, gbwHz: 10.0e6, slewRate: 13.0e6, outputResistance: 30, inputResistance: 100_000, maxOutputCurrent: 0.038, railHeadroom: 2.0, supplyPos: 15, supplyNeg: -15, positiveRail: 15, negativeRail: -15, inputOffsetVoltage: 0.0005, package: "DIP-8" },
  },
  {
    id: "OPA2277",
    title: "OPA2277",
    manufacturer: "Texas Instruments (Burr-Brown)",
    package: "DIP-8",
    description: "Високопрецизійний здвоєний ОУ з малим дрейфом (Aol = 128 дБ, GBW 1 МГц)",
    parameters: { gain: 2_500_000, openLoopGain: 2_500_000, gbwHz: 1.0e6, slewRate: 0.8e6, outputResistance: 35, inputResistance: 100e6, maxOutputCurrent: 0.035, railHeadroom: 1.2, supplyPos: 15, supplyNeg: -15, positiveRail: 15, negativeRail: -15, inputOffsetVoltage: 0.00002, package: "DIP-8" },
  },
];

// ============================================================================
// 12. ANALOG COMPARATORS (A_COMPARATOR) — 10 parts
// ============================================================================

export const CATALOG_COMPARATOR_MODELS: CatalogDeviceModel[] = [
  {
    id: "GENERIC_COMP",
    title: "Generic Comparator",
    manufacturer: "Standard",
    package: "GENERIC",
    description: "Навчальний аналоговий компаратор (0…5 В, гістерезис 10 мВ)",
    parameters: { highVoltage: 5.0, lowVoltage: 0.0, hysteresis: 0.01, outputResistance: 10, inputResistance: 1e12, responseTimeNs: 100, openCollector: false, supplyPos: 5.0, supplyNeg: 0.0, maxOutputCurrent: 0.02, package: "GENERIC" },
  },
  {
    id: "LM393",
    title: "LM393",
    manufacturer: "Texas Instruments / STMicro",
    package: "DIP-8",
    description: "Здвоєний компаратор із відкритим колектором (2–36 В, tresp = 300 нс)",
    parameters: { highVoltage: 5.0, lowVoltage: 0.15, hysteresis: 0.002, outputResistance: 25, inputResistance: 1e7, responseTimeNs: 300, openCollector: true, supplyPos: 5.0, supplyNeg: 0.0, maxOutputCurrent: 0.016, package: "DIP-8" },
  },
  {
    id: "LM339",
    title: "LM339",
    manufacturer: "Texas Instruments / STMicro",
    package: "DIP-14",
    description: "Чотириканальний компаратор із відкритим колектором (2–36 В, tresp = 300 нс)",
    parameters: { highVoltage: 5.0, lowVoltage: 0.15, hysteresis: 0.002, outputResistance: 25, inputResistance: 1e7, responseTimeNs: 300, openCollector: true, supplyPos: 5.0, supplyNeg: 0.0, maxOutputCurrent: 0.016, package: "DIP-14" },
  },
  {
    id: "LM311",
    title: "LM311",
    manufacturer: "Texas Instruments / STMicro",
    package: "DIP-8",
    description: "Швидкий диференційний компаратор зі стробом (50 мА вихід, tresp = 165 нс)",
    parameters: { highVoltage: 5.0, lowVoltage: 0.2, hysteresis: 0.003, outputResistance: 15, inputResistance: 2e6, responseTimeNs: 165, openCollector: true, supplyPos: 5.0, supplyNeg: 0.0, maxOutputCurrent: 0.05, package: "DIP-8" },
  },
  {
    id: "LM2903",
    title: "LM2903",
    manufacturer: "Texas Instruments / onsemi",
    package: "SOIC-8",
    description: "Індустріальний здвоєний компаратор із відкритим колектором (-40…+125 °C)",
    parameters: { highVoltage: 5.0, lowVoltage: 0.15, hysteresis: 0.002, outputResistance: 25, inputResistance: 1e7, responseTimeNs: 300, openCollector: true, supplyPos: 5.0, supplyNeg: 0.0, maxOutputCurrent: 0.016, package: "SOIC-8" },
  },
  {
    id: "TLV3501",
    title: "TLV3501",
    manufacturer: "Texas Instruments",
    package: "SOT-23-6",
    description: "Надшвидкий push-pull rail-to-rail компаратор (4.5 нс, гістерезис 6 мВ)",
    parameters: { highVoltage: 5.0, lowVoltage: 0.05, hysteresis: 0.006, outputResistance: 12, inputResistance: 1e12, responseTimeNs: 4.5, openCollector: false, supplyPos: 5.0, supplyNeg: 0.0, maxOutputCurrent: 0.074, package: "SOT-23-6" },
  },
  {
    id: "MCP6541",
    title: "MCP6541",
    manufacturer: "Microchip",
    package: "DIP-8",
    description: "Надекономічний CMOS push-pull компаратор 600 нА (гістерезис 3.3 мВ)",
    parameters: { highVoltage: 5.0, lowVoltage: 0.05, hysteresis: 0.0033, outputResistance: 40, inputResistance: 1e13, responseTimeNs: 4000, openCollector: false, supplyPos: 5.0, supplyNeg: 0.0, maxOutputCurrent: 0.03, package: "DIP-8" },
  },
  {
    id: "MAX9021",
    title: "MAX9021",
    manufacturer: "Analog Devices (Maxim)",
    package: "SC70-5",
    description: "Мікропотужний однополярний push-pull компаратор 3.3 В (гістерезис 4 мВ)",
    parameters: { highVoltage: 3.3, lowVoltage: 0.05, hysteresis: 0.004, outputResistance: 35, inputResistance: 1e12, responseTimeNs: 3000, openCollector: false, supplyPos: 3.3, supplyNeg: 0.0, maxOutputCurrent: 0.02, package: "SC70-5" },
  },
  {
    id: "LM319",
    title: "LM319",
    manufacturer: "Texas Instruments / STMicro",
    package: "DIP-14",
    description: "Високошвидкісний здвоєний компаратор (tresp = 80 нс, 25 мА)",
    parameters: { highVoltage: 5.0, lowVoltage: 0.2, hysteresis: 0.003, outputResistance: 18, inputResistance: 5e6, responseTimeNs: 80, openCollector: true, supplyPos: 5.0, supplyNeg: 0.0, maxOutputCurrent: 0.025, package: "DIP-14" },
  },
  {
    id: "TLC3702",
    title: "TLC3702",
    manufacturer: "Texas Instruments",
    package: "DIP-8",
    description: "Здвоєний LinCMOS мікропотужний push-pull компаратор (tresp = 1.1 мкс)",
    parameters: { highVoltage: 5.0, lowVoltage: 0.05, hysteresis: 0.003, outputResistance: 30, inputResistance: 1e12, responseTimeNs: 1100, openCollector: false, supplyPos: 5.0, supplyNeg: 0.0, maxOutputCurrent: 0.02, package: "DIP-8" },
  },
];

// ============================================================================
// 13. FIXED LINEAR VOLTAGE REGULATORS & LDOs (A_VREG_FIXED) — 18 parts
// ============================================================================

export const CATALOG_VREG_FIXED_MODELS: CatalogDeviceModel[] = [
  {
    id: "LM7805",
    title: "LM7805 / 5 V",
    manufacturer: "Texas Instruments / STMicro / onsemi",
    package: "TO-220",
    description: "Класичний позитивний лінійний стабілізатор 5 В, 1 А",
    parameters: { outputVoltage: 5.0, dropoutVoltage: 2.0, outputResistance: 0.08, currentLimit: 1.0, quiescentCurrent: 0.005, maxInputVoltage: 35, package: "TO-220" },
  },
  {
    id: "LM7806",
    title: "LM7806 / 6 V",
    manufacturer: "STMicroelectronics / onsemi",
    package: "TO-220",
    description: "Позитивний лінійний стабілізатор 6 В, 1 А",
    parameters: { outputVoltage: 6.0, dropoutVoltage: 2.0, outputResistance: 0.08, currentLimit: 1.0, quiescentCurrent: 0.005, maxInputVoltage: 35, package: "TO-220" },
  },
  {
    id: "LM7808",
    title: "LM7808 / 8 V",
    manufacturer: "STMicroelectronics / onsemi",
    package: "TO-220",
    description: "Позитивний лінійний стабілізатор 8 В, 1 А",
    parameters: { outputVoltage: 8.0, dropoutVoltage: 2.0, outputResistance: 0.08, currentLimit: 1.0, quiescentCurrent: 0.005, maxInputVoltage: 35, package: "TO-220" },
  },
  {
    id: "LM7809",
    title: "LM7809 / 9 V",
    manufacturer: "STMicroelectronics / onsemi",
    package: "TO-220",
    description: "Позитивний лінійний стабілізатор 9 В, 1 А",
    parameters: { outputVoltage: 9.0, dropoutVoltage: 2.0, outputResistance: 0.08, currentLimit: 1.0, quiescentCurrent: 0.005, maxInputVoltage: 35, package: "TO-220" },
  },
  {
    id: "LM7812",
    title: "LM7812 / 12 V",
    manufacturer: "Texas Instruments / STMicro / onsemi",
    package: "TO-220",
    description: "Позитивний лінійний стабілізатор 12 В, 1 А",
    parameters: { outputVoltage: 12.0, dropoutVoltage: 2.0, outputResistance: 0.08, currentLimit: 1.0, quiescentCurrent: 0.005, maxInputVoltage: 35, package: "TO-220" },
  },
  {
    id: "LM7815",
    title: "LM7815 / 15 V",
    manufacturer: "Texas Instruments / STMicro / onsemi",
    package: "TO-220",
    description: "Позитивний лінійний стабілізатор 15 В, 1 А для живлення ОУ",
    parameters: { outputVoltage: 15.0, dropoutVoltage: 2.0, outputResistance: 0.1, currentLimit: 1.0, quiescentCurrent: 0.006, maxInputVoltage: 35, package: "TO-220" },
  },
  {
    id: "LM7818",
    title: "LM7818 / 18 V",
    manufacturer: "STMicroelectronics / onsemi",
    package: "TO-220",
    description: "Позитивний лінійний стабілізатор 18 В, 1 А",
    parameters: { outputVoltage: 18.0, dropoutVoltage: 2.2, outputResistance: 0.1, currentLimit: 1.0, quiescentCurrent: 0.006, maxInputVoltage: 35, package: "TO-220" },
  },
  {
    id: "LM7824",
    title: "LM7824 / 24 V",
    manufacturer: "STMicroelectronics / onsemi",
    package: "TO-220",
    description: "Позитивний лінійний стабілізатор 24 В, 1 А",
    parameters: { outputVoltage: 24.0, dropoutVoltage: 2.5, outputResistance: 0.12, currentLimit: 1.0, quiescentCurrent: 0.006, maxInputVoltage: 40, package: "TO-220" },
  },
  {
    id: "LM78L05",
    title: "LM78L05 / 5 V (100 mA)",
    manufacturer: "Texas Instruments / STMicro",
    package: "TO-92",
    description: "Малопотужний стабілізатор 5 В, 100 мА у корпусі TO-92",
    parameters: { outputVoltage: 5.0, dropoutVoltage: 1.7, outputResistance: 0.2, currentLimit: 0.1, quiescentCurrent: 0.003, maxInputVoltage: 30, package: "TO-92" },
  },
  {
    id: "LM78L12",
    title: "LM78L12 / 12 V (100 mA)",
    manufacturer: "Texas Instruments / STMicro",
    package: "TO-92",
    description: "Малопотужний стабілізатор 12 В, 100 мА у корпусі TO-92",
    parameters: { outputVoltage: 12.0, dropoutVoltage: 1.7, outputResistance: 0.25, currentLimit: 0.1, quiescentCurrent: 0.0035, maxInputVoltage: 35, package: "TO-92" },
  },
  {
    id: "AMS1117-1.8",
    title: "AMS1117-1.8 / 1.8 V",
    manufacturer: "AMS / сумісні",
    package: "SOT-223",
    description: "LDO стабілізатор 1.8 В, 800 мА (dropout 1.1 В)",
    parameters: { outputVoltage: 1.8, dropoutVoltage: 1.1, outputResistance: 0.12, currentLimit: 0.8, quiescentCurrent: 0.005, maxInputVoltage: 15, package: "SOT-223" },
  },
  {
    id: "AMS1117-2.5",
    title: "AMS1117-2.5 / 2.5 V",
    manufacturer: "AMS / сумісні",
    package: "SOT-223",
    description: "LDO стабілізатор 2.5 В, 800 мА (dropout 1.1 В)",
    parameters: { outputVoltage: 2.5, dropoutVoltage: 1.1, outputResistance: 0.12, currentLimit: 0.8, quiescentCurrent: 0.005, maxInputVoltage: 15, package: "SOT-223" },
  },
  {
    id: "AMS1117-3.3",
    title: "AMS1117-3.3 / 3.3 V",
    manufacturer: "AMS / сумісні",
    package: "SOT-223",
    description: "Популярний LDO стабілізатор 3.3 В, 800 мА для мікроконтролерів",
    parameters: { outputVoltage: 3.3, dropoutVoltage: 1.1, outputResistance: 0.12, currentLimit: 0.8, quiescentCurrent: 0.005, maxInputVoltage: 15, package: "SOT-223" },
  },
  {
    id: "AMS1117-5.0",
    title: "AMS1117-5.0 / 5 V",
    manufacturer: "AMS / сумісні",
    package: "SOT-223",
    description: "LDO стабілізатор 5 В, 800 мА (dropout 1.1 В)",
    parameters: { outputVoltage: 5.0, dropoutVoltage: 1.1, outputResistance: 0.12, currentLimit: 0.8, quiescentCurrent: 0.005, maxInputVoltage: 15, package: "SOT-223" },
  },
  {
    id: "LD1117V33",
    title: "LD1117V33 / 3.3 V",
    manufacturer: "STMicroelectronics",
    package: "TO-220",
    description: "LDO стабілізатор 3.3 В, 800 мА у корпусі TO-220 (dropout 1.0 В)",
    parameters: { outputVoltage: 3.3, dropoutVoltage: 1.0, outputResistance: 0.1, currentLimit: 0.8, quiescentCurrent: 0.005, maxInputVoltage: 15, package: "TO-220" },
  },
  {
    id: "MCP1700-3.3",
    title: "MCP1700-3.3 / 3.3 V (Ultra-LDO)",
    manufacturer: "Microchip",
    package: "TO-92",
    description: "Надекономічний LDO 3.3 В, 250 мА (Iq = 1.6 мкА, dropout 0.18 В)",
    parameters: { outputVoltage: 3.3, dropoutVoltage: 0.178, outputResistance: 0.18, currentLimit: 0.25, quiescentCurrent: 0.0000016, maxInputVoltage: 6, package: "TO-92" },
  },
  {
    id: "LM2940-5.0",
    title: "LM2940-5.0 / 5 V (LDO 1 A)",
    manufacturer: "Texas Instruments",
    package: "TO-220",
    description: "Силовий LDO стабілізатор 5 В, 1 А (dropout 0.5 В)",
    parameters: { outputVoltage: 5.0, dropoutVoltage: 0.5, outputResistance: 0.07, currentLimit: 1.0, quiescentCurrent: 0.01, maxInputVoltage: 26, package: "TO-220" },
  },
  {
    id: "LP2950-3.3",
    title: "LP2950-3.3 / 3.3 V (Micropower LDO)",
    manufacturer: "Texas Instruments / onsemi",
    package: "TO-92",
    description: "Мікропотужний LDO 3.3 В, 100 мА (Iq = 75 мкА, dropout 0.38 В)",
    parameters: { outputVoltage: 3.3, dropoutVoltage: 0.38, outputResistance: 0.2, currentLimit: 0.1, quiescentCurrent: 0.000075, maxInputVoltage: 30, package: "TO-92" },
  },
];

// ============================================================================
// 14. INSTRUMENTATION AMPLIFIERS (A_INSTRUMENTATION_AMP) — 6 parts
// ============================================================================

export const CATALOG_INA_MODELS: CatalogDeviceModel[] = [
  {
    id: "GENERIC_INA",
    title: "Generic Instrumentation Amp",
    manufacturer: "Standard",
    package: "GENERIC",
    description: "Навчальний інструментальний підсилювач (G = 1 + 50k/RG, CMRR 120 дБ)",
    parameters: { gain: 10, baseGain: 1, gainNumerator: 50_000, gainResistor: 5556, cmrrDb: 120, gbwHz: 2.0e6, slewRate: 5.0e6, inputResistance: 1e10, outputResistance: 10, maxOutputCurrent: 0.025, railHeadroom: 1.0, supplyPos: 15, supplyNeg: -15, positiveRail: 15, negativeRail: -15, package: "GENERIC" },
  },
  {
    id: "INA128",
    title: "INA128",
    manufacturer: "Texas Instruments (Burr-Brown)",
    package: "DIP-8",
    description: "Прецизійний малопотужний INA (G = 1 + 50k/RG, CMRR 120 дБ, ±15 В)",
    parameters: { gain: 10, baseGain: 1, gainNumerator: 50_000, gainResistor: 5556, cmrrDb: 120, gbwHz: 1.3e6, slewRate: 4.0e6, inputResistance: 1e10, outputResistance: 25, maxOutputCurrent: 0.025, railHeadroom: 1.4, supplyPos: 15, supplyNeg: -15, positiveRail: 15, negativeRail: -15, package: "DIP-8" },
  },
  {
    id: "INA126",
    title: "INA126",
    manufacturer: "Texas Instruments (Burr-Brown)",
    package: "DIP-8",
    description: "Мікропотужний INA для тензомостів (G = 5 + 80k/RG, CMRR 94 дБ)",
    parameters: { gain: 10, baseGain: 5, gainNumerator: 80_000, gainResistor: 16_000, cmrrDb: 94, gbwHz: 200e3, slewRate: 0.4e6, inputResistance: 1e9, outputResistance: 40, maxOutputCurrent: 0.015, railHeadroom: 0.9, supplyPos: 15, supplyNeg: -15, positiveRail: 15, negativeRail: -15, package: "DIP-8" },
  },
  {
    id: "AD620",
    title: "AD620",
    manufacturer: "Analog Devices",
    package: "DIP-8",
    description: "Класичний прецизійний INA для ЕКГ і датчиків (G = 1 + 49.4k/RG, CMRR 130 дБ)",
    parameters: { gain: 10, baseGain: 1, gainNumerator: 49_400, gainResistor: 5489, cmrrDb: 130, gbwHz: 1.0e6, slewRate: 1.2e6, inputResistance: 1e10, outputResistance: 25, maxOutputCurrent: 0.018, railHeadroom: 1.2, supplyPos: 15, supplyNeg: -15, positiveRail: 15, negativeRail: -15, package: "DIP-8" },
  },
  {
    id: "AD623",
    title: "AD623",
    manufacturer: "Analog Devices",
    package: "DIP-8",
    description: "Однополярний rail-to-rail INA 3–12 В (G = 1 + 100k/RG, CMRR 105 дБ)",
    parameters: { gain: 10, baseGain: 1, gainNumerator: 100_000, gainResistor: 11_111, cmrrDb: 105, gbwHz: 800e3, slewRate: 0.3e6, inputResistance: 2e9, outputResistance: 35, maxOutputCurrent: 0.015, railHeadroom: 0.05, supplyPos: 5, supplyNeg: 0, positiveRail: 5, negativeRail: 0, package: "DIP-8" },
  },
  {
    id: "INA333",
    title: "INA333",
    manufacturer: "Texas Instruments",
    package: "VSSOP-8",
    description: "Надекономічний zero-drift rail-to-rail INA 1.8–5.5 В (G = 1 + 100k/RG)",
    parameters: { gain: 10, baseGain: 1, gainNumerator: 100_000, gainResistor: 11_111, cmrrDb: 115, gbwHz: 150e3, slewRate: 0.16e6, inputResistance: 1e11, outputResistance: 45, maxOutputCurrent: 0.012, railHeadroom: 0.05, supplyPos: 5, supplyNeg: 0, positiveRail: 5, negativeRail: 0, package: "VSSOP-8" },
  },
];

// ============================================================================
// 15. H-BRIDGE MOTOR DRIVERS (A_BRIDGE_H) — 5 parts
// ============================================================================

export const CATALOG_BRIDGE_H_MODELS: CatalogDeviceModel[] = [
  {
    id: "L293D",
    title: "L293D",
    manufacturer: "Texas Instruments / STMicro",
    package: "DIP-16",
    description: "Класичний біполярний H-міст із захисними діодами (4.5–36 В, 0.6 А пост. / 1.2 А пік)",
    parameters: { onResistance: 1.8, offResistance: 10_000_000, vDrop: 1.3, saturationDrop: 2.6, logicThreshold: 2.3, minVoltage: 4.5, maxVoltage: 36, maxCurrent: 0.6, peakCurrent: 1.2, quiescentCurrent: 0.02, hasFlybackDiodes: true, package: "DIP-16" },
  },
  {
    id: "L298N",
    title: "L298N",
    manufacturer: "STMicroelectronics",
    package: "Multiwatt-15",
    description: "Потужний подвійний біполярний H-міст (5–46 В, 2 А пост. / 3 А пік)",
    parameters: { onResistance: 1.2, offResistance: 10_000_000, vDrop: 1.4, saturationDrop: 3.2, logicThreshold: 2.3, minVoltage: 5.0, maxVoltage: 46, maxCurrent: 2.0, peakCurrent: 3.0, quiescentCurrent: 0.036, hasFlybackDiodes: false, package: "Multiwatt-15" },
  },
  {
    id: "TB6612FNG",
    title: "TB6612FNG",
    manufacturer: "Toshiba",
    package: "SSOP-24",
    description: "Ефективний MOSFET H-міст із низькими втратами (2.5–15 В, 1.2 А, RDS(on) = 0.5 Ом)",
    parameters: { onResistance: 0.5, offResistance: 10_000_000, vDrop: 0.05, saturationDrop: 0.1, logicThreshold: 1.5, minVoltage: 2.5, maxVoltage: 15, maxCurrent: 1.2, peakCurrent: 3.2, quiescentCurrent: 0.002, hasFlybackDiodes: true, package: "SSOP-24" },
  },
  {
    id: "DRV8833",
    title: "DRV8833",
    manufacturer: "Texas Instruments",
    package: "HTSSOP-16",
    description: "Низьковольтний MOSFET H-міст для робототехніки (2.7–10.8 В, 1.5 А, 0.4 Ом)",
    parameters: { onResistance: 0.4, offResistance: 10_000_000, vDrop: 0.04, saturationDrop: 0.08, logicThreshold: 1.5, minVoltage: 2.7, maxVoltage: 10.8, maxCurrent: 1.5, peakCurrent: 2.0, quiescentCurrent: 0.0017, hasFlybackDiodes: true, package: "HTSSOP-16" },
  },
  {
    id: "DRV8871",
    title: "DRV8871",
    manufacturer: "Texas Instruments",
    package: "HSOP-8",
    description: "Силовий одноканальний MOSFET H-міст 3.6 А (6.5–45 В, RDS(on) = 0.56 Ом)",
    parameters: { onResistance: 0.56, offResistance: 10_000_000, vDrop: 0.05, saturationDrop: 0.1, logicThreshold: 1.5, minVoltage: 6.5, maxVoltage: 45, maxCurrent: 3.6, peakCurrent: 3.6, quiescentCurrent: 0.003, hasFlybackDiodes: true, package: "HSOP-8" },
  },
];

// ============================================================================
// 16. STANDARD DIGITAL LOGIC IC ALIASES (74HC / 74LS / CD4000) — 48 parts
// ============================================================================

export const CATALOG_DIGITAL_IC_ALIASES: DigitalIcCatalogEntry[] = [
  // ---- 74HC High-Speed CMOS (2..6 V) ----
  {
    id: "74HC00",
    partNumber: "74HC00",
    family: "74HC",
    baseKind: "NAND",
    title: "74HC00 — Quad 2-Input NAND",
    package: "DIP-14",
    description: "4× 2-входові елементи І-НЕ (CMOS 2–6 В, tpd ≈ 8 нс)",
    props: { inputCount: 2, gatesPerPackage: 4, supplyVoltageMin: 2, supplyVoltageMax: 6, propagationDelayNs: 8, package: "DIP-14" },
  },
  {
    id: "74HC02",
    partNumber: "74HC02",
    family: "74HC",
    baseKind: "NOR",
    title: "74HC02 — Quad 2-Input NOR",
    package: "DIP-14",
    description: "4× 2-входові елементи АБО-НЕ (CMOS 2–6 В, tpd ≈ 8 нс)",
    props: { inputCount: 2, gatesPerPackage: 4, supplyVoltageMin: 2, supplyVoltageMax: 6, propagationDelayNs: 8, package: "DIP-14" },
  },
  {
    id: "74HC04",
    partNumber: "74HC04",
    family: "74HC",
    baseKind: "NOT",
    title: "74HC04 — Hex Inverter",
    package: "DIP-14",
    description: "6× інверторів НЕ (CMOS 2–6 В, tpd ≈ 7 нс)",
    props: { gatesPerPackage: 6, supplyVoltageMin: 2, supplyVoltageMax: 6, propagationDelayNs: 7, package: "DIP-14" },
  },
  {
    id: "74HC08",
    partNumber: "74HC08",
    family: "74HC",
    baseKind: "AND",
    title: "74HC08 — Quad 2-Input AND",
    package: "DIP-14",
    description: "4× 2-входові елементи І (CMOS 2–6 В, tpd ≈ 8 нс)",
    props: { inputCount: 2, gatesPerPackage: 4, supplyVoltageMin: 2, supplyVoltageMax: 6, propagationDelayNs: 8, package: "DIP-14" },
  },
  {
    id: "74HC10",
    partNumber: "74HC10",
    family: "74HC",
    baseKind: "NAND",
    title: "74HC10 — Triple 3-Input NAND",
    package: "DIP-14",
    description: "3× 3-входові елементи І-НЕ (CMOS 2–6 В, tpd ≈ 9 нс)",
    props: { inputCount: 3, gatesPerPackage: 3, supplyVoltageMin: 2, supplyVoltageMax: 6, propagationDelayNs: 9, package: "DIP-14" },
  },
  {
    id: "74HC14",
    partNumber: "74HC14",
    family: "74HC",
    baseKind: "NOT",
    title: "74HC14 — Hex Schmitt-Trigger Inverter",
    package: "DIP-14",
    description: "6× інверторів із тригером Шмітта для формування фронтів і антидребезгу (tpd ≈ 12 нс)",
    props: { gatesPerPackage: 6, schmittTrigger: true, supplyVoltageMin: 2, supplyVoltageMax: 6, propagationDelayNs: 12, package: "DIP-14" },
  },
  {
    id: "74HC20",
    partNumber: "74HC20",
    family: "74HC",
    baseKind: "NAND",
    title: "74HC20 — Dual 4-Input NAND",
    package: "DIP-14",
    description: "2× 4-входові елементи І-НЕ (CMOS 2–6 В, tpd ≈ 9 нс)",
    props: { inputCount: 4, gatesPerPackage: 2, supplyVoltageMin: 2, supplyVoltageMax: 6, propagationDelayNs: 9, package: "DIP-14" },
  },
  {
    id: "74HC32",
    partNumber: "74HC32",
    family: "74HC",
    baseKind: "OR",
    title: "74HC32 — Quad 2-Input OR",
    package: "DIP-14",
    description: "4× 2-входові елементи АБО (CMOS 2–6 В, tpd ≈ 8 нс)",
    props: { inputCount: 2, gatesPerPackage: 4, supplyVoltageMin: 2, supplyVoltageMax: 6, propagationDelayNs: 8, package: "DIP-14" },
  },
  {
    id: "74HC73",
    partNumber: "74HC73",
    family: "74HC",
    baseKind: "JK_FF",
    title: "74HC73 — Dual J-K Flip-Flop with Reset",
    package: "DIP-14",
    description: "2× JK-тригери зі спадним фронтом такту та асинхронним скиданням",
    props: { gatesPerPackage: 2, supplyVoltageMin: 2, supplyVoltageMax: 6, propagationDelayNs: 16, package: "DIP-14" },
  },
  {
    id: "74HC74",
    partNumber: "74HC74",
    family: "74HC",
    baseKind: "DFF",
    title: "74HC74 — Dual D-Type Flip-Flop",
    package: "DIP-14",
    description: "2× D-тригери з переднім фронтом CLK та входами Set/Reset (tpd ≈ 14 нс)",
    props: { gatesPerPackage: 2, supplyVoltageMin: 2, supplyVoltageMax: 6, propagationDelayNs: 14, package: "DIP-14" },
  },
  {
    id: "74HC85",
    partNumber: "74HC85",
    family: "74HC",
    baseKind: "COMPARATOR_4BIT",
    title: "74HC85 — 4-Bit Magnitude Comparator",
    package: "DIP-16",
    description: "4-бітний цифровий компаратор величин A > B, A = B, A < B із каскадуванням",
    props: { bits: 4, supplyVoltageMin: 2, supplyVoltageMax: 6, propagationDelayNs: 22, package: "DIP-16" },
  },
  {
    id: "74HC86",
    partNumber: "74HC86",
    family: "74HC",
    baseKind: "XOR",
    title: "74HC86 — Quad 2-Input XOR",
    package: "DIP-14",
    description: "4× 2-входові елементи Виключне АБО / XOR (CMOS 2–6 В, tpd ≈ 10 нс)",
    props: { inputCount: 2, gatesPerPackage: 4, supplyVoltageMin: 2, supplyVoltageMax: 6, propagationDelayNs: 10, package: "DIP-14" },
  },
  {
    id: "74HC107",
    partNumber: "74HC107",
    family: "74HC",
    baseKind: "JK_FF",
    title: "74HC107 — Dual J-K Flip-Flop with Clear",
    package: "DIP-14",
    description: "2× JK-тригери з асинхронним скиданням Clear (CMOS 2–6 В, tpd ≈ 16 нс)",
    props: { gatesPerPackage: 2, supplyVoltageMin: 2, supplyVoltageMax: 6, propagationDelayNs: 16, package: "DIP-14" },
  },
  {
    id: "74HC125",
    partNumber: "74HC125",
    family: "74HC",
    baseKind: "TRISTATE",
    title: "74HC125 — Quad Tri-State Bus Buffer",
    package: "DIP-14",
    description: "4× шинні буфери з третім високоімпедансним станом Z (tpd ≈ 10 нс)",
    props: { gatesPerPackage: 4, supplyVoltageMin: 2, supplyVoltageMax: 6, propagationDelayNs: 10, package: "DIP-14" },
  },
  {
    id: "74HC138",
    partNumber: "74HC138",
    family: "74HC",
    baseKind: "DECODER2TO4",
    title: "74HC138 — 3-to-8 Line Decoder / Demux",
    package: "DIP-16",
    description: "Дешифратор 3→8 із дозволами для вибору периферії на шині (tpd ≈ 14 нс)",
    props: { activeLowOutputs: true, supplyVoltageMin: 2, supplyVoltageMax: 6, propagationDelayNs: 14, package: "DIP-16" },
  },
  {
    id: "74HC139",
    partNumber: "74HC139",
    family: "74HC",
    baseKind: "DECODER2TO4",
    title: "74HC139 — Dual 2-to-4 Line Decoder",
    package: "DIP-16",
    description: "Здвоєний дешифратор 2→4 / демультиплексор (CMOS 2–6 В, tpd ≈ 13 нс)",
    props: { gatesPerPackage: 2, activeLowOutputs: true, supplyVoltageMin: 2, supplyVoltageMax: 6, propagationDelayNs: 13, package: "DIP-16" },
  },
  {
    id: "74HC153",
    partNumber: "74HC153",
    family: "74HC",
    baseKind: "MUX4",
    title: "74HC153 — Dual 4:1 Multiplexer",
    package: "DIP-16",
    description: "Здвоєний 4-канальний мультиплексор / селектор даних (tpd ≈ 14 нс)",
    props: { gatesPerPackage: 2, supplyVoltageMin: 2, supplyVoltageMax: 6, propagationDelayNs: 14, package: "DIP-16" },
  },
  {
    id: "74HC161",
    partNumber: "74HC161",
    family: "74HC",
    baseKind: "COUNTER4",
    title: "74HC161 — 4-Bit Binary Counter (Async Reset)",
    package: "DIP-16",
    description: "4-бітний синхронний двійковий лічильник із паралельним завантаженням і асинхронним скиданням",
    props: { bits: 4, asyncReset: true, supplyVoltageMin: 2, supplyVoltageMax: 6, propagationDelayNs: 17, package: "DIP-16" },
  },
  {
    id: "74HC163",
    partNumber: "74HC163",
    family: "74HC",
    baseKind: "COUNTER4",
    title: "74HC163 — 4-Bit Binary Counter (Sync Reset)",
    package: "DIP-16",
    description: "4-бітний синхронний двійковий лічильник із синхронним скиданням",
    props: { bits: 4, asyncReset: false, supplyVoltageMin: 2, supplyVoltageMax: 6, propagationDelayNs: 17, package: "DIP-16" },
  },
  {
    id: "74HC266",
    partNumber: "74HC266",
    family: "74HC",
    baseKind: "XNOR",
    title: "74HC266 — Quad 2-Input XNOR",
    package: "DIP-14",
    description: "4× 2-входові елементи рівнозначності XNOR (CMOS 2–6 В, tpd ≈ 11 нс)",
    props: { inputCount: 2, gatesPerPackage: 4, supplyVoltageMin: 2, supplyVoltageMax: 6, propagationDelayNs: 11, package: "DIP-14" },
  },
  {
    id: "74HC279",
    partNumber: "74HC279",
    family: "74HC",
    baseKind: "SR_LATCH",
    title: "74HC279 — Quad S-R Latch",
    package: "DIP-16",
    description: "4× RS-засувки для усунення дребезгу контактів і зберігання стану (tpd ≈ 12 нс)",
    props: { gatesPerPackage: 4, supplyVoltageMin: 2, supplyVoltageMax: 6, propagationDelayNs: 12, package: "DIP-16" },
  },
  {
    id: "74HC283",
    partNumber: "74HC283",
    family: "74HC",
    baseKind: "ADDER_4BIT",
    title: "74HC283 — 4-Bit Binary Full Adder",
    package: "DIP-16",
    description: "4-бітний двійковий повний суматор із прискореним переносом (tpd ≈ 18 нс)",
    props: { bits: 4, supplyVoltageMin: 2, supplyVoltageMax: 6, propagationDelayNs: 18, package: "DIP-16" },
  },
  {
    id: "74HC595",
    partNumber: "74HC595",
    family: "74HC",
    baseKind: "SHIFT_REG8",
    title: "74HC595 — 8-Bit SIPO Shift Register",
    package: "DIP-16",
    description: "8-бітний регістр зсуву з вихідною засувкою і 3-стабільним виходом (SPI-розширювач портів)",
    props: { bits: 8, hasLatch: true, supplyVoltageMin: 2, supplyVoltageMax: 6, propagationDelayNs: 16, package: "DIP-16" },
  },

  // ---- 74LS Low-Power Schottky TTL (4.75..5.25 V) ----
  {
    id: "74LS00",
    partNumber: "74LS00",
    family: "74LS",
    baseKind: "NAND",
    title: "74LS00 — Quad 2-Input NAND (TTL)",
    package: "DIP-14",
    description: "Класичний TTL 4× 2-входовий І-НЕ (5 В, tpd ≈ 9 нс)",
    props: { inputCount: 2, gatesPerPackage: 4, supplyVoltageMin: 4.75, supplyVoltageMax: 5.25, propagationDelayNs: 9, package: "DIP-14" },
  },
  {
    id: "74LS02",
    partNumber: "74LS02",
    family: "74LS",
    baseKind: "NOR",
    title: "74LS02 — Quad 2-Input NOR (TTL)",
    package: "DIP-14",
    description: "Класичний TTL 4× 2-входовий АБО-НЕ (5 В, tpd ≈ 10 нс)",
    props: { inputCount: 2, gatesPerPackage: 4, supplyVoltageMin: 4.75, supplyVoltageMax: 5.25, propagationDelayNs: 10, package: "DIP-14" },
  },
  {
    id: "74LS04",
    partNumber: "74LS04",
    family: "74LS",
    baseKind: "NOT",
    title: "74LS04 — Hex Inverter (TTL)",
    package: "DIP-14",
    description: "Класичний TTL 6× інвертор НЕ (5 В, tpd ≈ 9 нс)",
    props: { gatesPerPackage: 6, supplyVoltageMin: 4.75, supplyVoltageMax: 5.25, propagationDelayNs: 9, package: "DIP-14" },
  },
  {
    id: "74LS08",
    partNumber: "74LS08",
    family: "74LS",
    baseKind: "AND",
    title: "74LS08 — Quad 2-Input AND (TTL)",
    package: "DIP-14",
    description: "Класичний TTL 4× 2-входовий І (5 В, tpd ≈ 8 нс)",
    props: { inputCount: 2, gatesPerPackage: 4, supplyVoltageMin: 4.75, supplyVoltageMax: 5.25, propagationDelayNs: 8, package: "DIP-14" },
  },
  {
    id: "74LS32",
    partNumber: "74LS32",
    family: "74LS",
    baseKind: "OR",
    title: "74LS32 — Quad 2-Input OR (TTL)",
    package: "DIP-14",
    description: "Класичний TTL 4× 2-входовий АБО (5 В, tpd ≈ 14 нс)",
    props: { inputCount: 2, gatesPerPackage: 4, supplyVoltageMin: 4.75, supplyVoltageMax: 5.25, propagationDelayNs: 14, package: "DIP-14" },
  },
  {
    id: "74LS47",
    partNumber: "74LS47",
    family: "74LS",
    baseKind: "BCD_TO_7SEG",
    title: "74LS47 — BCD-to-7-Segment Decoder (TTL)",
    package: "DIP-16",
    description: "Дешифратор BCD→7-сегментний індикатор із активним LOW виходом (для спільного анода)",
    props: { activeLowOutputs: true, commonAnode: true, supplyVoltageMin: 4.75, supplyVoltageMax: 5.25, propagationDelayNs: 45, package: "DIP-16" },
  },
  {
    id: "74LS74",
    partNumber: "74LS74",
    family: "74LS",
    baseKind: "DFF",
    title: "74LS74 — Dual D-Type Flip-Flop (TTL)",
    package: "DIP-14",
    description: "Класичний TTL 2× D-тригер із Set/Reset (5 В, tpd ≈ 15 нс)",
    props: { gatesPerPackage: 2, supplyVoltageMin: 4.75, supplyVoltageMax: 5.25, propagationDelayNs: 15, package: "DIP-14" },
  },
  {
    id: "74LS86",
    partNumber: "74LS86",
    family: "74LS",
    baseKind: "XOR",
    title: "74LS86 — Quad 2-Input XOR (TTL)",
    package: "DIP-14",
    description: "Класичний TTL 4× 2-входовий XOR (5 В, tpd ≈ 12 нс)",
    props: { inputCount: 2, gatesPerPackage: 4, supplyVoltageMin: 4.75, supplyVoltageMax: 5.25, propagationDelayNs: 12, package: "DIP-14" },
  },

  // ---- CD4000 Classic Wide-Voltage CMOS (3..15 V) ----
  {
    id: "CD4001",
    partNumber: "CD4001",
    family: "CD4000",
    baseKind: "NOR",
    title: "CD4001 — Quad 2-Input NOR (CMOS)",
    package: "DIP-14",
    description: "Широковольтний CMOS 4× 2-входовий АБО-НЕ (3–15 В, tpd ≈ 60 нс @ 5 В)",
    props: { inputCount: 2, gatesPerPackage: 4, supplyVoltageMin: 3, supplyVoltageMax: 15, propagationDelayNs: 60, package: "DIP-14" },
  },
  {
    id: "CD4008",
    partNumber: "CD4008",
    family: "CD4000",
    baseKind: "ADDER_4BIT",
    title: "CD4008 — 4-Bit Full Adder (CMOS)",
    package: "DIP-16",
    description: "4-бітний повний суматор серії CD4000 (3–15 В, tpd ≈ 160 нс @ 5 В)",
    props: { bits: 4, supplyVoltageMin: 3, supplyVoltageMax: 15, propagationDelayNs: 160, package: "DIP-16" },
  },
  {
    id: "CD4011",
    partNumber: "CD4011",
    family: "CD4000",
    baseKind: "NAND",
    title: "CD4011 — Quad 2-Input NAND (CMOS)",
    package: "DIP-14",
    description: "Класичний CMOS 4× 2-входовий І-НЕ (3–15 В, tpd ≈ 60 нс @ 5 В)",
    props: { inputCount: 2, gatesPerPackage: 4, supplyVoltageMin: 3, supplyVoltageMax: 15, propagationDelayNs: 60, package: "DIP-14" },
  },
  {
    id: "CD4013",
    partNumber: "CD4013",
    family: "CD4000",
    baseKind: "DFF",
    title: "CD4013 — Dual D-Type Flip-Flop (CMOS)",
    package: "DIP-14",
    description: "2× D-тригери серії CD4000 із Set/Reset (3–15 В, tpd ≈ 150 нс @ 5 В)",
    props: { gatesPerPackage: 2, supplyVoltageMin: 3, supplyVoltageMax: 15, propagationDelayNs: 150, package: "DIP-14" },
  },
  {
    id: "CD4027",
    partNumber: "CD4027",
    family: "CD4000",
    baseKind: "JK_FF",
    title: "CD4027 — Dual J-K Flip-Flop (CMOS)",
    package: "DIP-16",
    description: "2× JK-тригери master-slave із Set/Reset (3–15 В, tpd ≈ 150 нс @ 5 В)",
    props: { gatesPerPackage: 2, supplyVoltageMin: 3, supplyVoltageMax: 15, propagationDelayNs: 150, package: "DIP-16" },
  },
  {
    id: "CD4030",
    partNumber: "CD4030",
    family: "CD4000",
    baseKind: "XOR",
    title: "CD4030 — Quad 2-Input XOR (CMOS)",
    package: "DIP-14",
    description: "4× 2-входові елементи XOR серії CD4000 (3–15 В, tpd ≈ 100 нс @ 5 В)",
    props: { inputCount: 2, gatesPerPackage: 4, supplyVoltageMin: 3, supplyVoltageMax: 15, propagationDelayNs: 100, package: "DIP-14" },
  },
  {
    id: "CD4043",
    partNumber: "CD4043",
    family: "CD4000",
    baseKind: "SR_LATCH",
    title: "CD4043 — Quad NOR R-S Latch (CMOS)",
    package: "DIP-16",
    description: "4× RS-засувки на NOR-елементах із 3-стабільним виходом (3–15 В)",
    props: { gatesPerPackage: 4, supplyVoltageMin: 3, supplyVoltageMax: 15, propagationDelayNs: 140, package: "DIP-16" },
  },
  {
    id: "CD4049",
    partNumber: "CD4049",
    family: "CD4000",
    baseKind: "NOT",
    title: "CD4049 — Hex Inverting Buffer / Converter",
    package: "DIP-16",
    description: "6× інвертуючих буферів із перетворенням високих рівнів у TTL (3–15 В)",
    props: { gatesPerPackage: 6, supplyVoltageMin: 3, supplyVoltageMax: 15, propagationDelayNs: 60, package: "DIP-16" },
  },
  {
    id: "CD4050",
    partNumber: "CD4050",
    family: "CD4000",
    baseKind: "BUFFER",
    title: "CD4050 — Hex Non-Inverting Buffer / Converter",
    package: "DIP-16",
    description: "6× неінвертуючих буферів і перетворювачів логічних рівнів (3–15 В)",
    props: { gatesPerPackage: 6, supplyVoltageMin: 3, supplyVoltageMax: 15, propagationDelayNs: 60, package: "DIP-16" },
  },
  {
    id: "CD4063",
    partNumber: "CD4063",
    family: "CD4000",
    baseKind: "COMPARATOR_4BIT",
    title: "CD4063 — 4-Bit Magnitude Comparator (CMOS)",
    package: "DIP-16",
    description: "4-бітний компаратор величин A > B, A = B, A < B серії CD4000 (3–15 В)",
    props: { bits: 4, supplyVoltageMin: 3, supplyVoltageMax: 15, propagationDelayNs: 200, package: "DIP-16" },
  },
  {
    id: "CD4069",
    partNumber: "CD4069",
    family: "CD4000",
    baseKind: "NOT",
    title: "CD4069 — Hex Unbuffered Inverter (CMOS)",
    package: "DIP-14",
    description: "6× небуферизованих інверторів для генераторів і лінійних каскадів (3–15 В)",
    props: { gatesPerPackage: 6, supplyVoltageMin: 3, supplyVoltageMax: 15, propagationDelayNs: 55, package: "DIP-14" },
  },
  {
    id: "CD4071",
    partNumber: "CD4071",
    family: "CD4000",
    baseKind: "OR",
    title: "CD4071 — Quad 2-Input OR (CMOS)",
    package: "DIP-14",
    description: "4× 2-входові елементи АБО серії CD4000 (3–15 В, tpd ≈ 60 нс @ 5 В)",
    props: { inputCount: 2, gatesPerPackage: 4, supplyVoltageMin: 3, supplyVoltageMax: 15, propagationDelayNs: 60, package: "DIP-14" },
  },
  {
    id: "CD4077",
    partNumber: "CD4077",
    family: "CD4000",
    baseKind: "XNOR",
    title: "CD4077 — Quad 2-Input XNOR (CMOS)",
    package: "DIP-14",
    description: "4× 2-входові елементи XNOR серії CD4000 (3–15 В, tpd ≈ 100 нс @ 5 В)",
    props: { inputCount: 2, gatesPerPackage: 4, supplyVoltageMin: 3, supplyVoltageMax: 15, propagationDelayNs: 100, package: "DIP-14" },
  },
  {
    id: "CD4081",
    partNumber: "CD4081",
    family: "CD4000",
    baseKind: "AND",
    title: "CD4081 — Quad 2-Input AND (CMOS)",
    package: "DIP-14",
    description: "4× 2-входові елементи І серії CD4000 (3–15 В, tpd ≈ 60 нс @ 5 В)",
    props: { inputCount: 2, gatesPerPackage: 4, supplyVoltageMin: 3, supplyVoltageMax: 15, propagationDelayNs: 60, package: "DIP-14" },
  },
  {
    id: "CD4094",
    partNumber: "CD4094",
    family: "CD4000",
    baseKind: "SHIFT_REG8",
    title: "CD4094 — 8-Stage Shift-and-Store Bus Register",
    package: "DIP-16",
    description: "8-розрядний регістр зсуву із засувкою і 3-стабільними виходами (3–15 В)",
    props: { bits: 8, hasLatch: true, supplyVoltageMin: 3, supplyVoltageMax: 15, propagationDelayNs: 150, package: "DIP-16" },
  },
  {
    id: "CD4511",
    partNumber: "CD4511",
    family: "CD4000",
    baseKind: "BCD_TO_7SEG",
    title: "CD4511 — BCD-to-7-Segment Latch/Decoder/Driver",
    package: "DIP-16",
    description: "Дешифратор BCD→7-сегментний індикатор із засувкою та активним HIGH виходом (спільний катод)",
    props: { activeLowOutputs: false, commonAnode: false, supplyVoltageMin: 3, supplyVoltageMax: 15, propagationDelayNs: 180, package: "DIP-16" },
  },
  {
    id: "CD40106",
    partNumber: "CD40106",
    family: "CD4000",
    baseKind: "NOT",
    title: "CD40106 — Hex Schmitt-Trigger Inverter (CMOS)",
    package: "DIP-14",
    description: "6× широкодіапазонних інверторів із тригером Шмітта для RC-генераторів (3–15 В)",
    props: { gatesPerPackage: 6, schmittTrigger: true, supplyVoltageMin: 3, supplyVoltageMax: 15, propagationDelayNs: 140, package: "DIP-14" },
  },
];

// ============================================================================
// REGISTRY, FAMILY LABELS & HELPER API
// ============================================================================

export const CATALOG_MODELS_BY_KIND: Readonly<Record<string, readonly CatalogDeviceModel[]>> = Object.freeze({
  A_DIODE: CATALOG_DIODE_MODELS,
  A_SCHOTTKY_DIODE: CATALOG_SCHOTTKY_MODELS,
  A_ZENER_DIODE: CATALOG_ZENER_MODELS,
  A_LED: CATALOG_LED_MODELS,
  A_NPN: CATALOG_NPN_MODELS,
  A_PNP: CATALOG_PNP_MODELS,
  A_NMOS: CATALOG_NMOS_MODELS,
  A_PMOS: CATALOG_PMOS_MODELS,
  A_NJFET: CATALOG_NJFET_MODELS,
  A_PJFET: CATALOG_PJFET_MODELS,
  A_OP_AMP: CATALOG_OP_AMP_MODELS,
  A_COMPARATOR: CATALOG_COMPARATOR_MODELS,
  A_VREG_FIXED: CATALOG_VREG_FIXED_MODELS,
  A_INSTRUMENTATION_AMP: CATALOG_INA_MODELS,
  A_BRIDGE_H: CATALOG_BRIDGE_H_MODELS,
});

const KIND_ALIASES: Readonly<Record<string, string>> = Object.freeze({
  A_INA: "A_INSTRUMENTATION_AMP",
  A_H_BRIDGE: "A_BRIDGE_H",
  A_MOTOR_DRIVER_H: "A_BRIDGE_H",
});

const FAMILY_LABELS_BY_KIND: Readonly<Record<string, string>> = Object.freeze({
  A_DIODE: "Diode",
  A_SCHOTTKY_DIODE: "Schottky Diode",
  A_ZENER_DIODE: "Zener Diode",
  A_LED: "LED",
  A_NPN: "NPN BJT",
  A_PNP: "PNP BJT",
  A_NMOS: "N-MOSFET",
  A_PMOS: "P-MOSFET",
  A_NJFET: "N-JFET",
  A_PJFET: "P-JFET",
  A_OP_AMP: "Op-Amp",
  A_COMPARATOR: "Comparator",
  A_VREG_FIXED: "Voltage Regulator",
  A_INSTRUMENTATION_AMP: "Instrumentation Amp",
  A_BRIDGE_H: "H-Bridge Driver",
});

function resolveCanonicalKind(kind: string): string {
  return KIND_ALIASES[kind] ?? kind;
}

/**
 * Returns all catalog models registered for a given analog component kind
 * (supporting canonical kinds such as `A_NPN`, `A_OP_AMP`, `A_INSTRUMENTATION_AMP`,
 * `A_BRIDGE_H` as well as aliases like `A_INA` and `A_H_BRIDGE`).
 */
export function getCatalogModelsForKind(kind: string): readonly CatalogDeviceModel[] {
  const canonical = resolveCanonicalKind(kind);
  return CATALOG_MODELS_BY_KIND[canonical] ?? [];
}

/**
 * Finds a specific catalog model by component kind and model ID
 * (exact match first, then case-insensitive trimmed fallback).
 */
export function findCatalogModel(kind: string, modelId: string): CatalogDeviceModel | undefined {
  const models = getCatalogModelsForKind(kind);
  if (!models.length || !modelId) return undefined;
  const exact = models.find((item) => item.id === modelId);
  if (exact) return exact;
  const normalized = modelId.trim().toLowerCase();
  if (!normalized) return undefined;
  return models.find((item) => item.id.toLowerCase() === normalized || item.title.toLowerCase() === normalized);
}

/**
 * Returns the complete catalog of classic 74HC, 74LS, and CD4000 digital ICs.
 */
export function getDigitalIcCatalog(): readonly DigitalIcCatalogEntry[] {
  return CATALOG_DIGITAL_IC_ALIASES;
}

interface IndexedCatalogEntry {
  result: CatalogSearchResult;
  idLower: string;
  titleLower: string;
  searchBlob: string;
}

let cachedSearchIndex: IndexedCatalogEntry[] | null = null;

function buildSearchIndex(): IndexedCatalogEntry[] {
  if (cachedSearchIndex) return cachedSearchIndex;
  const entries: IndexedCatalogEntry[] = [];

  for (const [kind, models] of Object.entries(CATALOG_MODELS_BY_KIND)) {
    const family = FAMILY_LABELS_BY_KIND[kind] ?? kind;
    for (const model of models) {
      const pkg = model.package ?? (typeof model.parameters.package === "string" ? model.parameters.package : undefined);
      const result: CatalogSearchResult = {
        kind,
        id: model.id,
        title: model.title,
        family,
        package: pkg,
        description: model.description,
        props: { ...model.parameters, model: model.id },
      };
      const paramHints = Object.entries(model.parameters)
        .filter(([key]) => key === "zenerVoltage" || key === "outputVoltage" || key === "color" || key === "package")
        .map(([, val]) => String(val))
        .join(" ");
      const searchBlob = [
        model.id,
        model.title,
        family,
        kind,
        model.manufacturer ?? "",
        pkg ?? "",
        model.description ?? "",
        paramHints,
      ]
        .join(" ")
        .toLowerCase();
      entries.push({
        result,
        idLower: model.id.toLowerCase(),
        titleLower: model.title.toLowerCase(),
        searchBlob,
      });
    }
  }

  for (const ic of CATALOG_DIGITAL_IC_ALIASES) {
    const result: CatalogSearchResult = {
      kind: ic.baseKind,
      id: ic.id,
      title: ic.title,
      family: ic.family,
      package: ic.package,
      description: ic.description,
      props: { ...ic.props, model: ic.partNumber, partNumber: ic.partNumber, family: ic.family },
    };
    const searchBlob = [
      ic.id,
      ic.partNumber,
      ic.family,
      ic.baseKind,
      ic.title,
      ic.package,
      ic.description,
    ]
      .join(" ")
      .toLowerCase();
    entries.push({
      result,
      idLower: ic.partNumber.toLowerCase(),
      titleLower: ic.title.toLowerCase(),
      searchBlob,
    });
  }

  cachedSearchIndex = entries;
  return entries;
}

/**
 * Searches across both analog device models and digital IC aliases.
 * Supports multi-token queries (e.g. `"npn to-220"`, `"zener 5.1"`, `"74hc nand"`, `"ldo 3.3"`).
 * Results are ranked by exact part-number match, prefix match, title match, then full-text match.
 */
export function searchCatalogParts(query: string): CatalogSearchResult[] {
  const index = buildSearchIndex();
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return index.map((entry) => ({
      ...entry.result,
      props: { ...entry.result.props },
    }));
  }

  const tokens = normalized.split(/\s+/).filter(Boolean);
  const scored: Array<{ score: number; entry: IndexedCatalogEntry }> = [];

  for (const entry of index) {
    if (!tokens.every((token) => entry.searchBlob.includes(token))) continue;
    let score = 0;
    if (entry.idLower === normalized) {
      score = 100;
    } else if (entry.idLower.startsWith(normalized)) {
      score = 80;
    } else if (entry.titleLower.startsWith(normalized)) {
      score = 70;
    } else if (entry.idLower.includes(normalized)) {
      score = 60;
    } else if (entry.titleLower.includes(normalized)) {
      score = 50;
    } else {
      score = 30;
    }
    scored.push({ score, entry });
  }

  scored.sort((a, b) => b.score - a.score || a.entry.titleLower.localeCompare(b.entry.titleLower));
  return scored.map(({ entry }) => ({
    ...entry.result,
    props: { ...entry.result.props },
  }));
}

/**
 * Returns aggregate statistics for the component model catalog.
 */
export function getCatalogStats(): CatalogStats {
  const analogFamilies = Object.values(CATALOG_MODELS_BY_KIND);
  const analogModelCount = analogFamilies.reduce((sum, list) => sum + list.length, 0);
  const digitalFamilies = new Set(CATALOG_DIGITAL_IC_ALIASES.map((ic) => ic.family));
  return {
    analogModelCount,
    digitalIcCount: CATALOG_DIGITAL_IC_ALIASES.length,
    families: analogFamilies.length + digitalFamilies.size,
  };
}
