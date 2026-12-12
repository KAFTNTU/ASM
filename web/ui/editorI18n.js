export const LANG_STORAGE_KEY = "st841.logic-editor.lang";
let cachedLang = null;
const langListeners = new Set();
function normalizeLang(value) {
    if (value === "en")
        return "en";
    if (value === "uk")
        return "uk";
    return null;
}
export function getEditorLang() {
    if (cachedLang)
        return cachedLang;
    try {
        if (typeof localStorage !== "undefined") {
            const stored = normalizeLang(localStorage.getItem(LANG_STORAGE_KEY));
            if (stored) {
                cachedLang = stored;
                return stored;
            }
        }
    }
    catch {
        // Ignore storage access errors in headless or restricted contexts.
    }
    cachedLang = "uk";
    return cachedLang;
}
export function setEditorLang(lang) {
    const next = lang === "en" ? "en" : "uk";
    const prev = getEditorLang();
    cachedLang = next;
    try {
        if (typeof localStorage !== "undefined") {
            localStorage.setItem(LANG_STORAGE_KEY, next);
        }
    }
    catch {
        // Ignore storage write errors in headless or restricted contexts.
    }
    if (prev !== next) {
        for (const listener of [...langListeners]) {
            try {
                listener(next);
            }
            catch {
                // Keep other listeners running if one throws.
            }
        }
    }
}
export function toggleEditorLang() {
    const next = getEditorLang() === "uk" ? "en" : "uk";
    setEditorLang(next);
    return next;
}
export function onEditorLangChange(listener) {
    langListeners.add(listener);
    return () => {
        langListeners.delete(listener);
    };
}
export function tr(uk, en, lang) {
    const active = lang ?? getEditorLang();
    return active === "en" ? en : uk;
}
const COMPONENT_DICTIONARY = {
    // === Analog: Ground & Power Sources ===
    A_GND: {
        ukTitle: "Земля (GND)",
        enTitle: "Ground (GND)",
        ukDesc: "Опорний вузол нульового потенціалу (0 В)",
        enDesc: "Zero-volt reference ground node (0 V)",
        keywords: "ground gnd vss earth земля маса спільний",
    },
    A_VDC: {
        ukTitle: "Джерело постійної напруги",
        enTitle: "DC Voltage Source",
        ukDesc: "Ідеальне джерело постійної напруги (DC)",
        enDesc: "Ideal constant DC voltage source",
        keywords: "vdc power supply dc source живлення напруга",
    },
    A_VAC: {
        ukTitle: "Джерело змінної напруги",
        enTitle: "AC Voltage Source",
        ukDesc: "Синусоїдальне джерело напруги з регульованою частотою і фазою",
        enDesc: "Sinusoidal AC voltage source with configurable frequency and phase",
        keywords: "vac sine ac source синус змінна напруга",
    },
    A_IDC: {
        ukTitle: "Джерело постійного струму",
        enTitle: "DC Current Source",
        ukDesc: "Ідеальне джерело постійного струму",
        enDesc: "Ideal constant DC current source",
        keywords: "idc current source струм генератор струму",
    },
    A_BATTERY: {
        ukTitle: "Акумуляторна батарея",
        enTitle: "DC Battery",
        ukDesc: "Гальванічне джерело постійної напруги",
        enDesc: "Galvanic cell DC voltage source",
        keywords: "battery cell bt батарея акумулятор живлення",
    },
    A_PULSE_VOLTAGE_SOURCE: {
        ukTitle: "Імпульсне джерело напруги",
        enTitle: "Pulse Voltage Source",
        ukDesc: "Прямокутні імпульси з налаштуванням рівнів, частоти та заповнення",
        enDesc: "Rectangular pulse generator with adjustable levels, frequency, and duty cycle",
        keywords: "pulse square clock меандр імпульс генератор",
    },
    A_SOLAR_CELL: {
        ukTitle: "Сонячний фотоелемент",
        enTitle: "Solar Photovoltaic Cell",
        ukDesc: "Фотоелектричне джерело, струм якого залежить від освітленості",
        enDesc: "Photovoltaic cell generating illumination-dependent photocurrent",
        keywords: "solar pv panel сонячна панель батарея фотоелемент",
    },
    A_PWM_SOURCE: {
        ukTitle: "ШІМ-генератор напруги",
        enTitle: "PWM Voltage Source",
        ukDesc: "Джерело широтно-імпульсної модуляції з плавним керуванням заповненням",
        enDesc: "Pulse-width modulated voltage source with variable duty cycle",
        keywords: "pwm duty cycle шім модуляція імпульси",
    },
    // === Analog: Passive Elements ===
    A_RESISTOR: {
        ukTitle: "Резистор",
        enTitle: "Resistor",
        ukDesc: "Лінійний активний опір за законом Ома",
        enDesc: "Linear ohmic resistor",
        keywords: "resistor ohm r опір резистор ом",
    },
    A_POTENTIOMETER: {
        ukTitle: "Потенціометр",
        enTitle: "Potentiometer",
        ukDesc: "Змінний резистор із трьома виводами та рухомим повзунком",
        enDesc: "Three-terminal variable resistor with adjustable wiper",
        keywords: "potentiometer pot trimmer rv змінний резистор подільник повзунок",
    },
    A_NTC: {
        ukTitle: "Термістор NTC",
        enTitle: "NTC Thermistor",
        ukDesc: "Терморезистор із від’ємним температурним коефіцієнтом опору",
        enDesc: "Negative temperature coefficient thermistor",
        keywords: "ntc thermistor temperature терморезистор температура",
    },
    A_PTC: {
        ukTitle: "Термістор PTC",
        enTitle: "PTC Thermistor",
        ukDesc: "Терморезистор із додатним температурним коефіцієнтом опору",
        enDesc: "Positive temperature coefficient thermistor",
        keywords: "ptc thermistor posistor терморезистор позистор",
    },
    A_LDR: {
        ukTitle: "Фоторезистор",
        enTitle: "Photoresistor (LDR)",
        ukDesc: "Світлочутливий резистор, опір якого спадає зі зростанням освітленості",
        enDesc: "Light-dependent resistor whose resistance decreases with illumination",
        keywords: "ldr cds light photoresistor фоторезистор світло",
    },
    A_VARISTOR: {
        ukTitle: "Варистор",
        enTitle: "Varistor (MOV)",
        ukDesc: "Нелінійний напругозалежний резистор для захисту від перенапруг",
        enDesc: "Voltage-dependent nonlinear surge protection resistor",
        keywords: "varistor mov surge варистор захист перенапруга",
    },
    A_FUSE: {
        ukTitle: "Плавкий запобіжник",
        enTitle: "Fuse",
        ukDesc: "Захисний елемент, що розмикає коло при перевищенні номінального струму",
        enDesc: "Overcurrent protection fuse that opens when rated current is exceeded",
        keywords: "fuse overcurrent запобіжник захист струм",
    },
    A_CAPACITOR: {
        ukTitle: "Конденсатор",
        enTitle: "Capacitor",
        ukDesc: "Неполярний конденсатор постійної ємності",
        enDesc: "Non-polarized fixed capacitor",
        keywords: "capacitor cap farad c конденсатор ємність фарад",
    },
    A_ELECTROLYTIC_CAPACITOR: {
        ukTitle: "Електролітичний конденсатор",
        enTitle: "Electrolytic Capacitor",
        ukDesc: "Полярний конденсатор великої ємності для фільтрації живлення",
        enDesc: "Polarized high-capacitance electrolytic capacitor",
        keywords: "electrolytic polarized cap електроліт полярний конденсатор",
    },
    A_VARIABLE_CAPACITOR: {
        ukTitle: "Підлаштувальний конденсатор",
        enTitle: "Variable Capacitor",
        ukDesc: "Неполярний конденсатор зі змінною ємністю",
        enDesc: "Tunable non-polarized variable capacitor",
        keywords: "variable trimmer capacitor змінний конденсатор підлаштувальний",
    },
    A_INDUCTOR: {
        ukTitle: "Котушка індуктивності",
        enTitle: "Inductor",
        ukDesc: "Лінійний індуктивний елемент накопичення магнітної енергії",
        enDesc: "Linear magnetic energy storage inductor",
        keywords: "inductor coil choke henry l котушка індуктивність дросель генрі",
    },
    A_VARIABLE_INDUCTOR: {
        ukTitle: "Змінна котушка індуктивності",
        enTitle: "Variable Inductor",
        ukDesc: "Котушка з регульованою індуктивністю осердя",
        enDesc: "Adjustable-core variable inductor",
        keywords: "variable inductor coil змінна котушка індуктивність",
    },
    A_TRANSFORMER: {
        ukTitle: "Трансформатор",
        enTitle: "Transformer",
        ukDesc: "Двообмотковий трансформатор із заданим коефіцієнтом трансформації",
        enDesc: "Two-winding transformer with configurable turns ratio",
        keywords: "transformer winding isolation трансформатор обмотка",
    },
    A_CRYSTAL: {
        ukTitle: "Кварцовий резонатор",
        enTitle: "Quartz Crystal Resonator",
        ukDesc: "Еквівалентна послідовно-паралельна RLC-модель кварцу",
        enDesc: "Motional RLC equivalent model of a quartz crystal resonator",
        keywords: "crystal quartz xtal oscillator кварц резонатор",
    },
    A_FERRITE_BEAD: {
        ukTitle: "Феритовий фільтр-намистина",
        enTitle: "Ferrite Bead",
        ukDesc: "Індуктивно-резистивний елемент придушення високочастотних завад",
        enDesc: "High-frequency EMI suppression ferrite bead",
        keywords: "ferrite bead emi filter ферит фільтр завади",
    },
    A_RESISTOR_ARRAY4: {
        ukTitle: "Резисторна збірка (4 елементи)",
        enTitle: "4-Element Resistor Array",
        ukDesc: "Чотири незалежні узгоджені резистори в одному корпусі",
        enDesc: "Four isolated matched resistors in a single package",
        keywords: "rpack resistor network array резисторна збірка матриця",
    },
    // === Analog: Diodes & Optoelectronics ===
    A_DIODE: {
        ukTitle: "Випрямний діод",
        enTitle: "Rectifier Diode",
        ukDesc: "Кремнієвий p-n діод односторонньої провідності",
        enDesc: "Silicon p-n junction rectifier diode",
        keywords: "diode silicon rectifier 1n4148 1n4007 діод випрямляч",
    },
    A_LED: {
        ukTitle: "Світлодіод",
        enTitle: "Light-Emitting Diode (LED)",
        ukDesc: "Напівпровідниковий світлодіод із прямим падінням напруги та індикацією світіння",
        enDesc: "Analog light-emitting diode with forward voltage drop and brightness",
        keywords: "led light diode світлодіод індикатор",
    },
    A_IR_LED: {
        ukTitle: "Інфрачервоний світлодіод",
        enTitle: "Infrared LED (IR LED)",
        ukDesc: "ІЧ-випромінювач із низьким прямим падінням напруги (850–940 нм)",
        enDesc: "Infrared emitter diode with low forward voltage drop (850–940 nm)",
        keywords: "ir infrared led emitter інфрачервоний іч світлодіод",
    },
    A_LASER_DIODE: {
        ukTitle: "Лазерний діод",
        enTitle: "Laser Diode",
        ukDesc: "Напівпровідниковий лазер із пороговим струмом генерації",
        enDesc: "Semiconductor laser diode with lasing threshold current",
        keywords: "laser diode ld лазер лазерний діод",
    },
    A_ZENER_DIODE: {
        ukTitle: "Стабілітрон",
        enTitle: "Zener Diode",
        ukDesc: "Напівпровідниковий діод для стабілізації напруги на зворотному пробої",
        enDesc: "Reverse-breakdown voltage reference and regulation Zener diode",
        keywords: "zener reference breakdown стабілітрон стабілізація",
    },
    A_BRIDGE_RECTIFIER: {
        ukTitle: "Діодний міст",
        enTitle: "Full-Wave Bridge Rectifier",
        ukDesc: "Двопівперіодний мостовий випрямляч із чотирьох діодів",
        enDesc: "Four-diode Graetz full-wave bridge rectifier",
        keywords: "bridge rectifier fwb graetz діодний міст випрямляч",
    },
    A_SCHOTTKY_DIODE: {
        ukTitle: "Діод Шотткі",
        enTitle: "Schottky Barrier Diode",
        ukDesc: "Швидкодіючий діод метал–напівпровідник із малим прямим падінням",
        enDesc: "Fast low-forward-drop metal-semiconductor Schottky diode",
        keywords: "schottky fast diode 1n5819 шотткі діод",
    },
    A_TVS_DIODE: {
        ukTitle: "Захисний супресор",
        enTitle: "Bidirectional TVS Diode",
        ukDesc: "Двонапрямний обмежувач імпульсних перенапруг",
        enDesc: "Bidirectional transient voltage suppression clamping diode",
        keywords: "tvs transient suppressor супресор захист діод",
    },
    A_VARACTOR: {
        ukTitle: "Варикап",
        enTitle: "Varactor (Tuning Diode)",
        ukDesc: "Діод зі змінною бар’єрною ємністю, керованою зворотною напругою",
        enDesc: "Voltage-controlled variable junction capacitance tuning diode",
        keywords: "varactor varicap tuning варикап ємність",
    },
    A_PHOTODIODE: {
        ukTitle: "Фотодіод",
        enTitle: "Photodiode",
        ukDesc: "Оптичний приймач, що генерує зворотний фотострум під дією світла",
        enDesc: "Optical p-n detector generating reverse photocurrent under illumination",
        keywords: "photodiode optical sensor фотодіод датчик світла",
    },
    A_PHOTOTRANSISTOR: {
        ukTitle: "Фототранзистор",
        enTitle: "Phototransistor",
        ukDesc: "Оптично керований біполярний NPN-транзистор",
        enDesc: "Light-controlled NPN bipolar phototransistor",
        keywords: "phototransistor optical sensor фототранзистор оптика",
    },
    A_PHOTO_DARLINGTON: {
        ukTitle: "Фототранзистор Дарлінгтона",
        enTitle: "Photodarlington Transistor",
        ukDesc: "Високочутливий складений оптичний фототранзистор",
        enDesc: "High-gain Darlington optical phototransistor",
        keywords: "photodarlington optical фотодарлінгтон фототранзистор",
    },
    A_OPTOCOUPLER: {
        ukTitle: "Оптопара (оптрон)",
        enTitle: "Optocoupler (Phototransistor)",
        ukDesc: "Гальванічна розв’язка: вхідний світлодіод оптично керує вихідним фототранзистором",
        enDesc: "Galvanic isolator coupling an input LED to an output phototransistor",
        keywords: "optocoupler optoisolator pc817 4n25 оптрон оптопара розвязка",
    },
    // === Analog: Power Semiconductors & Regulators ===
    A_SCR: {
        ukTitle: "Тиристор",
        enTitle: "Silicon Controlled Rectifier (SCR)",
        ukDesc: "Однонапрямний силовий напівпровідниковий ключ із фіксацією стану",
        enDesc: "Unidirectional latching gate-triggered thyristor switch",
        keywords: "scr thyristor тиристор силовий ключ",
    },
    A_TRIAC: {
        ukTitle: "Симістор",
        enTitle: "TRIAC (Bidirectional Thyristor)",
        ukDesc: "Двонапрямний симетричний тиристор для комутації змінного струму",
        enDesc: "Bidirectional AC power switching triode thyristor",
        keywords: "triac ac switch симістор тріак змінний струм",
    },
    A_DIAC: {
        ukTitle: "Діністор симетричний",
        enTitle: "DIAC Trigger Diode",
        ukDesc: "Двонапрямний лавинний елемент для фазового запуску симісторів",
        enDesc: "Bidirectional breakover trigger diode for TRIAC phase control",
        keywords: "diac db3 trigger діністор діаk запуск",
    },
    A_IGBT_N: {
        ukTitle: "Силовий біполярний транзистор з ізольованим затвором",
        enTitle: "N-Channel IGBT",
        ukDesc: "Високовольтний силовий ключ з керуванням напругою на затворі",
        enDesc: "Insulated-gate bipolar power transistor switch",
        keywords: "igbt power transistor силовий транзистор ізольований затвор",
    },
    A_VREG_FIXED: {
        ukTitle: "Лінійний стабілізатор напруги",
        enTitle: "Fixed Linear Voltage Regulator",
        ukDesc: "Інтегральний стабілізатор фіксованої напруги (серії 78xx / AMS1117)",
        enDesc: "Fixed-output positive linear voltage regulator (78xx / AMS1117)",
        keywords: "7805 7812 ams1117 ldo regulator стабілізатор напруги крен",
    },
    A_LM317: {
        ukTitle: "Регульований стабілізатор LM317",
        enTitle: "LM317 Adjustable Regulator",
        ukDesc: "Трьохвивідний регульований стабілізатор з опорною напругою 1.25 В між OUT і ADJ",
        enDesc: "Three-terminal adjustable positive regulator maintaining 1.25 V reference",
        keywords: "lm317 adjustable regulator регульований стабілізатор",
    },
    // === Analog: Transistors ===
    A_NPN: {
        ukTitle: "Біполярний NPN транзистор",
        enTitle: "NPN Bipolar Transistor",
        ukDesc: "Нелінійна BJT-модель зі струмовим підсиленням β, насиченням та ефектом Ерлі",
        enDesc: "Nonlinear NPN BJT with forward beta, VBE drop, saturation, and Early effect",
        keywords: "npn bjt transistor 2n2222 2n3904 bc547 транзистор біполярний",
    },
    A_PNP: {
        ukTitle: "Біполярний PNP транзистор",
        enTitle: "PNP Bipolar Transistor",
        ukDesc: "Комплементарна нелінійна BJT-модель p-n-p структури",
        enDesc: "Complementary nonlinear PNP bipolar junction transistor",
        keywords: "pnp bjt transistor 2n3906 bc557 транзистор біполярний",
    },
    A_DARLINGTON_NPN: {
        ukTitle: "Складений NPN транзистор Дарлінгтона",
        enTitle: "NPN Darlington Transistor",
        ukDesc: "Каскадна пара NPN-транзисторів із надвисоким коефіцієнтом підсилення струму",
        enDesc: "High-current-gain compound NPN Darlington pair",
        keywords: "darlington npn tip120 складений транзистор дарлінгтона",
    },
    A_DARLINGTON_PNP: {
        ukTitle: "Складений PNP транзистор Дарлінгтона",
        enTitle: "PNP Darlington Transistor",
        ukDesc: "Каскадна пара PNP-транзисторів із надвисоким коефіцієнтом підсилення струму",
        enDesc: "High-current-gain compound PNP Darlington pair",
        keywords: "darlington pnp tip125 складений транзистор дарлінгтона",
    },
    A_NMOS: {
        ukTitle: "Польовий N-канальний МДН-транзистор",
        enTitle: "N-Channel Enhancement MOSFET",
        ukDesc: "Польовий транзистор зі збагаченням, пороговою напругою Vth і захисним діодом",
        enDesc: "N-channel enhancement-mode MOSFET with threshold voltage, RDS(on), and body diode",
        keywords: "nmos mosfet 2n7000 irfz44n польовий транзистор мосфет",
    },
    A_PMOS: {
        ukTitle: "Польовий P-канальний МДН-транзистор",
        enTitle: "P-Channel Enhancement MOSFET",
        ukDesc: "Комплементарний P-канальний польовий транзистор зі збагаченням",
        enDesc: "P-channel enhancement-mode MOSFET with threshold voltage, RDS(on), and body diode",
        keywords: "pmos mosfet irf9540 польовий транзистор мосфет",
    },
    A_NJFET: {
        ukTitle: "Польовий N-канальний транзистор із p-n переходом",
        enTitle: "N-Channel JFET",
        ukDesc: "Польовий транзистор із керуючим p-n переходом і нормально відкритим N-каналом",
        enDesc: "Depletion-mode N-channel junction field-effect transistor",
        keywords: "njfet jfet 2n5457 j201 польовий транзистор",
    },
    A_PJFET: {
        ukTitle: "Польовий P-канальний транзистор із p-n переходом",
        enTitle: "P-Channel JFET",
        ukDesc: "Польовий транзистор із керуючим p-n переходом і нормально відкритим P-каналом",
        enDesc: "Depletion-mode P-channel junction field-effect transistor",
        keywords: "pjfet jfet j177 польовий транзистор",
    },
    // === Analog: Amplifiers, Timers & Dependent Sources ===
    A_OP_AMP: {
        ukTitle: "Операційний підсилювач",
        enTitle: "Operational Amplifier (Op-Amp)",
        ukDesc: "Диференційний підсилювач із великим коефіцієнтом підсилення та обмеженням за шинами живлення",
        enDesc: "High-gain differential operational amplifier with supply-rail clipping",
        keywords: "opamp op-amp lm358 lm741 tl072 операційний підсилювач оп",
    },
    A_COMPARATOR: {
        ukTitle: "Аналоговий компаратор",
        enTitle: "Voltage Comparator",
        ukDesc: "Порівнює напруги на входах + і − з регульованим гістерезисом",
        enDesc: "Compares non-inverting and inverting voltages with configurable hysteresis",
        keywords: "comparator lm393 lm311 компаратор порівняння",
    },
    A_INSTRUMENTATION_AMP: {
        ukTitle: "Інструментальний підсилювач",
        enTitle: "Instrumentation Amplifier (INA)",
        ukDesc: "Прецизійний диференційний підсилювач із високим вхідним опором і входом опорного зміщення REF",
        enDesc: "Precision differential instrumentation amplifier with REF offset pin",
        keywords: "ina instrumentation amp ad620 ina128 інструментальний підсилювач",
    },
    A_SCHMITT_TRIGGER: {
        ukTitle: "Аналоговий тригер Шмітта",
        enTitle: "Analog Schmitt Trigger",
        ukDesc: "Формувач крутих фронтів із верхнім та нижнім порогами гістерезису",
        enDesc: "Hysteretic threshold wave shaper with upper and lower trip points",
        keywords: "schmitt trigger hysteresis тригер шмітта гістерезис",
    },
    A_TIMER_555: {
        ukTitle: "Інтегральний таймер 555",
        enTitle: "555 Precision Timer IC",
        ukDesc: "Універсальний таймер із дільником 1/3 і 2/3 VCC, тригером та ключем розряду",
        enDesc: "Classic 555 timer IC with 1/3 and 2/3 VCC comparators, flip-flop, and discharge stage",
        keywords: "ne555 lm555 timer oscillator таймер генератор",
    },
    A_ANALOG_SWITCH: {
        ukTitle: "Керований аналоговий ключ",
        enTitle: "Voltage-Controlled Analog Switch",
        ukDesc: "Двонапрямний аналоговий ключ КМОН, керований напругою входу CTRL",
        enDesc: "Bidirectional CMOS transmission gate switch controlled by CTRL voltage",
        keywords: "analog switch cd4066 bilateral аналоговий ключ комутатор",
    },
    A_VCVS: {
        ukTitle: "Джерело напруги, кероване напругою",
        enTitle: "Voltage-Controlled Voltage Source (VCVS)",
        ukDesc: "Лінійне залежне джерело напруги з коефіцієнтом передачі E = A · Vin",
        enDesc: "Linear dependent voltage source V(OUT) = A · V(IN)",
        keywords: "vcvs dependent source залежне джерело напруги",
    },
    A_VCCS: {
        ukTitle: "Джерело струму, кероване напругою",
        enTitle: "Voltage-Controlled Current Source (VCCS)",
        ukDesc: "Лінійне джерело крутизни перетворення Iout = gm · Vin",
        enDesc: "Linear transconductance current source I(OUT) = gm · V(IN)",
        keywords: "vccs transconductance gm залежне джерело струму крутизна",
    },
    // === Analog: Switches, Relays & Electromechanical Loads ===
    A_SWITCH: {
        ukTitle: "Однополюсний вимикач (SPST)",
        enTitle: "SPST Toggle Switch",
        ukDesc: "Інтерактивний однополюсний вимикач замикання/розмикання кола",
        enDesc: "Interactive single-pole single-throw circuit switch",
        keywords: "switch spst toggle вимикач тумблер ключ",
    },
    A_PUSH_BUTTON: {
        ukTitle: "Тактова кнопка нормально розімкнена",
        enTitle: "Momentary Push Button (NO)",
        ukDesc: "Замикає контакти під час утримання натискання",
        enDesc: "Normally-open momentary contact push button",
        keywords: "button pushbutton momentary no кнопка тактова",
    },
    A_SPDT_SWITCH: {
        ukTitle: "Перекидний перемикач (SPDT)",
        enTitle: "SPDT Changeover Switch",
        ukDesc: "Однополюсний перемикач на два напрямки між виводами A та B",
        enDesc: "Single-pole double-throw switch routing COM between A and B",
        keywords: "spdt switch changeover перемикач перекидний",
    },
    A_DPST_SWITCH: {
        ukTitle: "Двополюсний вимикач (DPST)",
        enTitle: "DPST Dual Switch",
        ukDesc: "Дві синхронно керовані ізольовані контактні групи на замикання",
        enDesc: "Double-pole single-throw coupled dual switch",
        keywords: "dpst dual switch двополюсний вимикач",
    },
    A_DPDT_SWITCH: {
        ukTitle: "Двополюсний перекидний перемикач (DPDT)",
        enTitle: "DPDT Dual Changeover Switch",
        ukDesc: "Дві синхронні перекидні контактні групи для комутації та реверсу",
        enDesc: "Double-pole double-throw coupled changeover switch",
        keywords: "dpdt reversing switch перемикач двополюсний реверс",
    },
    A_ROTARY_SWITCH_1P4T: {
        ukTitle: "Галетний перемикач на 4 положення (1P4T)",
        enTitle: "1P4T Rotary Selector Switch",
        ukDesc: "Поворотний селектор одного загального входу на чотири лінії",
        enDesc: "Single-pole four-throw rotary selector switch",
        keywords: "rotary selector 1p4t поворотний галетний перемикач",
    },
    A_RELAY: {
        ukTitle: "Електромагнітне реле (NO)",
        enTitle: "Electromagnetic Relay (SPST-NO)",
        ukDesc: "Котушка керування з гістерезисом замикає ізольований силовий контакт",
        enDesc: "Coil-driven electromagnetic relay with normally-open contact and hysteresis",
        keywords: "relay coil spst реле котушка контакт",
    },
    A_RELAY_SPDT: {
        ukTitle: "Електромагнітне перекидне реле (SPDT)",
        enTitle: "SPDT Changeover Relay",
        ukDesc: "Котушка перемикає рухомий контакт COM між клемами NC та NO",
        enDesc: "Electromagnetic relay switching COM between NC and NO contacts",
        keywords: "relay spdt changeover реле перекидне",
    },
    A_LAMP: {
        ukTitle: "Лампа розжарювання",
        enTitle: "Incandescent Indicator Lamp",
        ukDesc: "Активне світлове навантаження з яскравістю, пропорційною потужності",
        enDesc: "Resistive indicator lamp with power-dependent illumination",
        keywords: "lamp bulb light лампа лампочка навантаження",
    },
    A_BUZZER: {
        ukTitle: "Активний п’єзозумер",
        enTitle: "Active Piezo Buzzer",
        ukDesc: "Звуковий сигналізатор постійного струму з фіксованою резонансною частотою",
        enDesc: "DC piezo audio buzzer load",
        keywords: "buzzer beeper audio зумер пищалка звук",
    },
    A_SPEAKER: {
        ukTitle: "Акустичний динамік",
        enTitle: "Loudspeaker",
        ukDesc: "Електродинамічний гучномовець із заданим номінальним імпедансом",
        enDesc: "Acoustic loudspeaker load with configurable nominal impedance",
        keywords: "speaker audio 8ohm динамік гучномовець",
    },
    A_DC_MOTOR: {
        ukTitle: "Колекторний двигун постійного струму",
        enTitle: "Brushed DC Motor",
        ukDesc: "Електромеханічна модель із проти-ЕРС, обертовим моментом та інерцією ротора",
        enDesc: "Dynamic brushed DC motor with back-EMF, torque constant, and rotor inertia",
        keywords: "dc motor rpm shaft двигун мотор обертання",
    },
    A_SOLENOID: {
        ukTitle: "Електромагнітний соленоїд",
        enTitle: "Linear Solenoid Actuator",
        ukDesc: "Індуктивно-активна котушка з розрахунком тягового зусилля осердя",
        enDesc: "RL coil actuator with electromagnetic pull-force estimation",
        keywords: "solenoid electromagnet actuator соленоїд електромагніт клапан",
    },
    A_DC_FAN: {
        ukTitle: "Вентилятор постійного струму",
        enTitle: "DC Cooling Fan",
        ukDesc: "Електродвигун із квадратичним аеродинамічним моментом опору крильчатки",
        enDesc: "Brushless DC fan model with aerodynamic load torque",
        keywords: "fan cooler airflow вентилятор кулер охолодження",
    },
    A_HEATER: {
        ukTitle: "Резистивний нагрівач",
        enTitle: "Resistive Heater Element",
        ukDesc: "Тепловий елемент із теплоємністю, тепловим опором і ТКО",
        enDesc: "Electro-thermal resistive heating element with thermal mass",
        keywords: "heater thermal joule нагрівач тен тепло",
    },
    A_BRIDGE_H: {
        ukTitle: "Мостовий драйвер двигуна (H-міст)",
        enTitle: "H-Bridge Motor Driver (L298N/L293D)",
        ukDesc: "Повний міст керування напрямком, ШІМ-швидкістю та гальмуванням двигуна DC",
        enDesc: "Full H-bridge DC motor driver supporting forward, reverse, brake, and PWM enable",
        keywords: "h-bridge l298n l293d motor driver драйвер двигуна міст реверс",
    },
    // === Analog: Sensors & Multi-Color Indicators ===
    A_THERMOCOUPLE: {
        ukTitle: "Термопара",
        enTitle: "Thermocouple Sensor",
        ukDesc: "Термоелектричний датчик із термо-ЕРС Зеєбека між гарячим і холодним спаями",
        enDesc: "Seebeck thermoelectric sensor generating voltage from junction temperature difference",
        keywords: "thermocouple k-type seebeck термопара температура датчик",
    },
    A_HALL_SENSOR: {
        ukTitle: "Лінійний датчик Холла",
        enTitle: "Linear Hall-Effect Sensor",
        ukDesc: "Ратіометричний перетворювач індукції магнітного поля у вихідну напругу",
        enDesc: "Ratiometric magnetic flux density Hall-effect voltage sensor",
        keywords: "hall magnetic field sensor датчик холла магнітне поле",
    },
    A_MICROPHONE: {
        ukTitle: "Електретний мікрофон",
        enTitle: "Electret Microphone",
        ukDesc: "Перетворювач рівня звукового тиску (дБ SPL) у змінну напругу аудіосигналу",
        enDesc: "Acoustic transducer converting sound pressure level (dB SPL) to AC audio voltage",
        keywords: "microphone mic audio spl мікрофон звук датчик",
    },
    A_PIEZO: {
        ukTitle: "П’єзоелектричний датчик",
        enTitle: "Piezoelectric Sensor",
        ukDesc: "Ємнісний п’єзоперетворювач механічного зусилля та вібрації в електричний заряд",
        enDesc: "Capacitive piezoelectric force and vibration transducer",
        keywords: "piezo vibration force sensor пєзо вібрація тиск",
    },
    A_REED_SWITCH: {
        ukTitle: "Магнітний геркон",
        enTitle: "Magnetic Reed Switch",
        ukDesc: "Герметичний магнітокерований контакт із гістерезисом спрацювання",
        enDesc: "Hermetically sealed magnetically actuated reed switch",
        keywords: "reed magnetic switch геркон магнітний контакт",
    },
    A_TILT_SWITCH: {
        ukTitle: "Датчик кута нахилу",
        enTitle: "Tilt Angle Switch",
        ukDesc: "Гравітаційний контакт, що замикається при перевищенні порогового кута",
        enDesc: "Orientation sensor closing its contact past a threshold tilt angle",
        keywords: "tilt angle orientation sensor датчик нахилу кут",
    },
    A_PRESSURE_SENSOR: {
        ukTitle: "Аналоговий датчик тиску",
        enTitle: "Ratiometric Pressure Sensor",
        ukDesc: "Вимірювач тиску в кПа з лінійним ратіометричним виходом 10…90% VCC",
        enDesc: "Analog kPa pressure transducer with 10–90% VCC ratiometric output",
        keywords: "pressure kpa baro sensor датчик тиску манометр",
    },
    A_CURRENT_SENSOR: {
        ukTitle: "Датчик струму на ефекті Холла",
        enTitle: "Hall Current Sensor (ACS712)",
        ukDesc: "Вимірює прохідний струм через низькоомний шунт із ізольованим аналоговим виходом",
        enDesc: "Inline low-resistance current sensor with ratiometric voltage output",
        keywords: "current sensor acs712 shunt датчик струму шунт",
    },
    A_RGB_LED: {
        ukTitle: "Триколірний RGB-світлодіод",
        enTitle: "Common-Cathode RGB LED",
        ukDesc: "Аналоговий RGB-випромінювач із трьома анодами (R, G, B) та спільним катодом",
        enDesc: "Three-channel analog RGB LED with independent R, G, B anodes and common cathode",
        keywords: "rgb led color триколірний світлодіод",
    },
    A_DUAL_COLOR_LED: {
        ukTitle: "Двоколірний світлодіод (червоний/зелений)",
        enTitle: "Bi-Color R/G LED",
        ukDesc: "Двокристальний світлодіод зі спільним катодом для індикації режимів",
        enDesc: "Dual-die red/green LED with common cathode",
        keywords: "bicolor dual led двоколірний світлодіод",
    },
    // === Analog: Measuring & Bench Instruments ===
    A_VOLTMETER: {
        ukTitle: "Цифровий вольтметр",
        enTitle: "Digital Voltmeter",
        ukDesc: "Високоомний паралельний вимірювач різниці потенціалів",
        enDesc: "High-impedance parallel voltage meter",
        keywords: "voltmeter dvm voltage meter вольтметр напруга вимірювання",
    },
    A_AMMETER: {
        ukTitle: "Цифровий амперметр",
        enTitle: "Digital Ammeter",
        ukDesc: "Низькоомний послідовний вимірювач сили струму в колі",
        enDesc: "Low-impedance series current meter",
        keywords: "ammeter current meter амперметр струм вимірювання",
    },
    A_FREQUENCY_METER: {
        ukTitle: "Цифровий частотомір",
        enTitle: "Frequency Counter",
        ukDesc: "Вимірює частоту коливань за переходами через заданий поріг з гістерезисом",
        enDesc: "Digital frequency counter with adjustable trigger threshold and hysteresis",
        keywords: "frequency counter hz meter частотомір герц частота",
    },
    A_OSCILLOSCOPE_2CH: {
        ukTitle: "Двоканальний осцилограф",
        enTitle: "2-Channel Oscilloscope",
        ukDesc: "Двоканальний осцилограф із розгорткою Y/T, фігурами Лісажу X/Y та зовнішнім тригером",
        enDesc: "Dual-channel oscilloscope with Y/T timebase, X/Y Lissajous mode, and external trigger",
        keywords: "oscilloscope scope xsc lissajous осцилограф канали графік",
    },
    A_FUNCTION_GEN: {
        ukTitle: "Функціональний генератор сигналів",
        enTitle: "Function Generator (XFG)",
        ukDesc: "Лабораторний генератор синуса, трикутника, меандра та пилкоподібної напруги",
        enDesc: "Bench waveform generator producing sine, triangle, square, and sawtooth signals",
        keywords: "function generator waveform xfg awg генератор сигналів форм",
    },
    A_MULTIMETER: {
        ukTitle: "Цифровий мультиметр",
        enTitle: "Digital Multimeter (DMM)",
        ukDesc: "Універсальний прилад вимірювання постійної/змінної напруги, струму, опору та рівня в дБ",
        enDesc: "Bench digital multimeter measuring DC/AC voltage, DC/AC current, resistance, and dB",
        keywords: "multimeter dmm xmm tester мультиметр тестер омметр",
    },
    A_WATTMETER: {
        ukTitle: "Цифровий ватметр",
        enTitle: "Digital Wattmeter",
        ukDesc: "Вимірює активну потужність у ватах та коефіцієнт потужності (cos φ)",
        enDesc: "Measures active power (W) and power factor (cos φ) via voltage and current coils",
        keywords: "wattmeter power factor xwm ватметр потужність",
    },
    A_BODE_PLOTTER: {
        ukTitle: "Аналізатор АЧХ та ФЧХ",
        enTitle: "Bode Plotter (AC Frequency Response)",
        ukDesc: "Побудовник логарифмічних амплітудно- і фазочастотних характеристик чотириполюсників",
        enDesc: "Logarithmic magnitude (dB) and phase (°) frequency-response analyzer",
        keywords: "bode plotter ac sweep frequency response ачх фчх частотна характеристика",
    },
    A_VOLTAGE_PROBE: {
        ukTitle: "Вузловий щуп напруги",
        enTitle: "Interactive Voltage Probe",
        ukDesc: "Компактний пробник миттєвої вузлової напруги відносно землі (100 МОм)",
        enDesc: "Compact single-pin node voltage measurement probe referenced to GND",
        keywords: "voltage probe prv щуп пробник напруги",
    },
    A_CURRENT_PROBE: {
        ukTitle: "Послідовний щуп струму",
        enTitle: "Series Current Probe",
        ukDesc: "Компактний датчик струму вітки з надмалим внутрішнім опором (1 мкОм)",
        enDesc: "Ultra-low-resistance inline branch current measurement probe",
        keywords: "current probe pri щуп пробник струму",
    },
    // === Mixed-Signal & ADuC841 MCU Analog Interfaces ===
    A_ADUC_ADC_IN: {
        ukTitle: "Аналоговий вхід АЦП ADuC841 (AIN)",
        enTitle: "ADuC841 12-Bit ADC Input (AIN)",
        ukDesc: "Подає напругу схеми на вхід AIN0…AIN7 вбудованого 12-розрядного АЦП мікроконтролера",
        enDesc: "Feeds analog circuit voltage directly into ADuC841 MCU 12-bit ADC channel AIN0–AIN7",
        keywords: "aduc841 adc ain analog input ацп мікроконтролер канал",
    },
    A_DAC_8BIT: {
        ukTitle: "8-розрядний цифро-аналоговий перетворювач",
        enTitle: "8-Bit Digital-to-Analog Converter (DAC)",
        ukDesc: "Перетворює 8-бітний паралельний код D0…D7 в аналогову напругу пропорційно Vref",
        enDesc: "Converts parallel 8-bit binary input D0–D7 into analog voltage VOUT = (code/255)·Vref",
        keywords: "dac 8bit converter цап цифро аналоговий перетворювач",
    },
    A_ADC_8BIT: {
        ukTitle: "8-розрядний аналого-цифровий перетворювач",
        enTitle: "8-Bit Flash Analog-to-Digital Converter (ADC)",
        ukDesc: "Оцифровує вхідну напругу VIN (0…Vref) у паралельний 8-бітний код D0…D7",
        enDesc: "Quantizes analog input VIN (0–Vref) onto parallel 8-bit outputs D0–D7",
        keywords: "adc flash 8bit converter ацп аналого цифровий перетворювач",
    },
    // === Digital: Inputs & Sources ===
    SWITCH: {
        ukTitle: "Логічний перемикач (0 / 1)",
        enTitle: "Interactive Logic Switch (0 / 1)",
        ukDesc: "Фіксований інтерактивний задавач логічного нуля або одиниці",
        enDesc: "Interactive toggle source driving logic 0 or logic 1",
        keywords: "logic switch toggle input логічний перемикач вхід тумблер",
    },
    BUTTON: {
        ukTitle: "Логічна кнопка",
        enTitle: "Momentary Logic Pushbutton",
        ukDesc: "Формує високий рівень 1 під час утримання натискання",
        enDesc: "Outputs logic 1 while held down, logic 0 when released",
        keywords: "logic button momentary логічна кнопка імпульс",
    },
    CLOCK: {
        ukTitle: "Тактовий генератор (CLK)",
        enTitle: "Digital Clock Generator (CLK)",
        ukDesc: "Формує періодичну прямокутну послідовність тактових імпульсів",
        enDesc: "Periodic square-wave digital clock signal source",
        keywords: "clock clk pulse oscillator тактовий генератор імпульси",
    },
    CONST0: {
        ukTitle: "Логічна константа 0",
        enTitle: "Logic Constant 0 (LOW)",
        ukDesc: "Джерело фіксованого низького логічного рівня",
        enDesc: "Fixed logic LOW (0) constant source",
        keywords: "const0 zero low константа нуль",
    },
    CONST1: {
        ukTitle: "Логічна константа 1",
        enTitle: "Logic Constant 1 (HIGH)",
        ukDesc: "Джерело фіксованого високого логічного рівня",
        enDesc: "Fixed logic HIGH (1) constant source",
        keywords: "const1 one high vdd константа одиниця",
    },
    DIP4: {
        ukTitle: "4-розрядний DIP-перемикач",
        enTitle: "4-Bit DIP Switch Bank",
        ukDesc: "Блок із чотирьох незалежних бітових перемикачів Q0…Q3",
        enDesc: "Four-channel interactive binary DIP switch array Q0–Q3",
        keywords: "dip4 nibble binary switch перемикач чотири біти",
    },
    PORT_IN: {
        ukTitle: "Вхідний порт підсхеми",
        enTitle: "Subcircuit Input Port",
        ukDesc: "Зовнішній вхідний вивід користувацької інтегральної підсхеми",
        enDesc: "Input pin terminal for a hierarchical custom subcircuit",
        keywords: "port in pin subcircuit вхідний порт вивід підсхема",
    },
    PORT_OUT: {
        ukTitle: "Вихідний порт підсхеми",
        enTitle: "Subcircuit Output Port",
        ukDesc: "Зовнішній вихідний вивід користувацької інтегральної підсхеми",
        enDesc: "Output pin terminal for a hierarchical custom subcircuit",
        keywords: "port out pin subcircuit вихідний порт вивід підсхема",
    },
    // === Digital: Logic Gates ===
    AND: {
        ukTitle: "Логічний елемент І (AND)",
        enTitle: "AND Gate",
        ukDesc: "Кон’юнкція: вихід дорівнює 1 лише тоді, коли всі входи дорівнюють 1",
        enDesc: "Outputs HIGH (1) only when all inputs are HIGH",
        keywords: "and gate 74hc08 74ls08 конюнкція логічне і вентиль",
    },
    OR: {
        ukTitle: "Логічний елемент АБО (OR)",
        enTitle: "OR Gate",
        ukDesc: "Диз’юнкція: вихід дорівнює 1, якщо хоча б один вхід дорівнює 1",
        enDesc: "Outputs HIGH (1) when one or more inputs are HIGH",
        keywords: "or gate 74hc32 74ls32 дизюнкція логічне або вентиль",
    },
    NOT: {
        ukTitle: "Логічний інвертор НЕ (NOT)",
        enTitle: "NOT Gate (Inverter)",
        ukDesc: "Інвертує вхідний бінарний рівень на протилежний",
        enDesc: "Inverts the input logic state (74HC04)",
        keywords: "not inverter gate 74hc04 інвертор логічне не",
    },
    NAND: {
        ukTitle: "Логічний елемент І-НЕ (NAND)",
        enTitle: "NAND Gate",
        ukDesc: "Універсальний елемент Шеффера: інверсія логічного добутку",
        enDesc: "Universal inverted-AND logic gate (74HC00)",
        keywords: "nand gate 74hc00 cd4011 шеффер і-не вентиль",
    },
    NOR: {
        ukTitle: "Логічний елемент АБО-НЕ (NOR)",
        enTitle: "NOR Gate",
        ukDesc: "Універсальний елемент Пірса: інверсія логічної суми",
        enDesc: "Universal inverted-OR logic gate (74HC02)",
        keywords: "nor gate 74hc02 cd4001 пірс або-не вентиль",
    },
    XOR: {
        ukTitle: "Виключне АБО (XOR)",
        enTitle: "XOR Gate (Exclusive-OR)",
        ukDesc: "Сума за модулем 2: одиниця при непарній кількості одиниць на входах",
        enDesc: "Outputs HIGH (1) when an odd number of inputs are HIGH (74HC86)",
        keywords: "xor exor modulo2 74hc86 виключне або нерівнозначність",
    },
    XNOR: {
        ukTitle: "Виключне АБО-НЕ (XNOR)",
        enTitle: "XNOR Gate (Equivalence)",
        ukDesc: "Логічна рівнозначність: інверсія виключного АБО",
        enDesc: "Outputs HIGH (1) when an even number of inputs are HIGH (74HC266)",
        keywords: "xnor exnor equivalence рівнозначність виключне або-не",
    },
    BUFFER: {
        ukTitle: "Неінвертуючий буфер",
        enTitle: "Digital Buffer",
        ukDesc: "Повторює та відновлює логічний рівень вхідного сигналу",
        enDesc: "Non-inverting digital signal buffer (74HC34)",
        keywords: "buffer driver repeater буфер повторювач",
    },
    TRISTATE: {
        ukTitle: "Тристабільний шинний буфер",
        enTitle: "Tri-State Bus Buffer",
        ukDesc: "Передає сигнал при EN=1 або переходить у високоімпедансний стан Z при EN=0",
        enDesc: "Passes input when EN=1; enters high-impedance (Hi-Z) state when EN=0",
        keywords: "tristate 3state hiz bus buffer тристабільний буфер шина",
    },
    // === Digital: Combinational & Sequential MSI Blocks ===
    MUX4: {
        ukTitle: "Мультиплексор 4 в 1",
        enTitle: "4-to-1 Multiplexer (MUX)",
        ukDesc: "Комутує один із чотирьох входів D0…D3 на вихід Y за кодом селектора S1:S0",
        enDesc: "Selects one of four data inputs D0–D3 onto output Y via address S1:S0",
        keywords: "mux multiplexer 4to1 74hc153 мультиплексор селектор",
    },
    DECODER2TO4: {
        ukTitle: "Дешифратор 2 у 4",
        enTitle: "2-to-4 Line Decoder",
        ukDesc: "Активує один із чотирьох виходів Y0…Y3 відповідно до 2-бітної адреси A1:A0",
        enDesc: "Activates one of four mutually exclusive outputs Y0–Y3 from binary address A1:A0",
        keywords: "decoder demux 2to4 74hc139 дешифратор декодер",
    },
    FULL_ADDER: {
        ukTitle: "Однорозрядний повний суматор",
        enTitle: "1-Bit Full Adder",
        ukDesc: "Обчислює суму S та вихідний перенос Co трьох бітів A + B + Cin",
        enDesc: "Computes binary sum S and carry-out Co for inputs A + B + Cin",
        keywords: "full adder sum carry повний суматор перенос",
    },
    ADDER_4BIT: {
        ukTitle: "4-розрядний двійковий суматор (74HC283)",
        enTitle: "4-Bit Binary Full Adder (74HC283)",
        ukDesc: "Паралельне додавання слів A[3:0] + B[3:0] + Cin із виходом суми S[3:0] і переносу Co",
        enDesc: "Adds two 4-bit words A[3:0] + B[3:0] + Cin producing S[3:0] and carry Co",
        keywords: "74hc283 4bit adder суматор чотирирозрядний",
    },
    COMPARATOR_4BIT: {
        ukTitle: "4-розрядний цифровий компаратор (74HC85)",
        enTitle: "4-Bit Magnitude Comparator (74HC85)",
        ukDesc: "Порівнює два 4-бітні коди A[3:0] та B[3:0] і формує ознаки A>B, A=B, A<B",
        enDesc: "Compares two 4-bit binary words A[3:0] and B[3:0] with A>B, A=B, A<B outputs",
        keywords: "74hc85 magnitude comparator цифровий компаратор порівняння",
    },
    BCD_TO_7SEG: {
        ukTitle: "Дешифратор BCD у 7-сегментний код (CD4511)",
        enTitle: "BCD-to-7-Segment Latch/Decoder (CD4511)",
        ukDesc: "Перетворює двійково-десятковий код B3…B0 у сигнали керування сегментами A…G",
        enDesc: "Converts 4-bit BCD input into 7-segment display drive signals A–G with LT and BI",
        keywords: "cd4511 74ls47 bcd 7seg decoder дешифратор семисегментний",
    },
    SR_LATCH: {
        ukTitle: "Синхронний RS-тригер-засувка (CD4043)",
        enTitle: "Gated SR Latch (CD4043)",
        ukDesc: "Бістабільна засувка встановлення S і скидання R з входом дозволу EN",
        enDesc: "Set-Reset bistable latch with level-sensitive enable input EN",
        keywords: "sr rs latch flipflop cd4043 тригер засувка",
    },
    DFF: {
        ukTitle: "Синхронний D-тригер",
        enTitle: "Rising-Edge D Flip-Flop (74HC74)",
        ukDesc: "Записує біт входу D за переднім фронтом CLK із асинхронним скиданням R",
        enDesc: "Captures data D on rising CLK edge with asynchronous active-high reset R",
        keywords: "dff d flip-flop register 74hc74 тригер затримки",
    },
    JK_FF: {
        ukTitle: "Універсальний JK-тригер (74HC73)",
        enTitle: "JK Flip-Flop (74HC73)",
        ukDesc: "Підтримує зберігання, запис 0/1 та інверсію за переднім фронтом CLK і скидання R",
        enDesc: "Edge-triggered JK flip-flop supporting hold, set, reset, and toggle modes",
        keywords: "jk flip-flop 74hc73 тригер універсальний",
    },
    T_FF: {
        ukTitle: "Лічильний T-тригер (дільник частоти /2)",
        enTitle: "T Flip-Flop (Toggle /2 Divider)",
        ukDesc: "Інвертує стан Q на кожному передньому фронті CLK при T=1",
        enDesc: "Toggles output Q on each rising CLK edge when T=1",
        keywords: "t flip-flop toggle divider тригер лічильний дільник",
    },
    COUNTER4: {
        ukTitle: "4-розрядний двійковий лічильник",
        enTitle: "4-Bit Binary Counter (74HC161)",
        ukDesc: "Підраховує передні фронти тактового сигналу CLK у діапазоні 0…15 (0x0…0xF)",
        enDesc: "4-bit synchronous binary up-counter (0–15) with asynchronous reset",
        keywords: "counter 4bit binary 74hc161 74hc93 лічильник двійковий",
    },
    SHIFT_REG8: {
        ukTitle: "8-розрядний зсувний регістр (74HC595)",
        enTitle: "8-Bit Serial-In Parallel-Out Shift Register (74HC595)",
        ukDesc: "Послідовний прийом SER за фронтом CLK на паралельні виходи Q0…Q7 та каскад Q7'",
        enDesc: "Shifts serial data SER on rising CLK onto parallel outputs Q0–Q7 and cascade Q7'",
        keywords: "74hc595 shift register sipo зсувний регістр послідовний",
    },
    // === Digital: Indicators, Analyzers, MCU Pins & Custom Subcircuits ===
    LED: {
        ukTitle: "Логічний світлодіодний індикатор",
        enTitle: "Digital Logic LED Indicator",
        ukDesc: "Світиться при надходженні високого логічного рівня (1)",
        enDesc: "Visual indicator illuminating on logic HIGH (1)",
        keywords: "logic led indicator цифровий світлодіод індикатор",
    },
    PROBE: {
        ukTitle: "Логічний пробник стану (0 / 1 / X / Z)",
        enTitle: "4-State Logic Probe (0 / 1 / X / Z)",
        ukDesc: "Відображає поточний цифровий стан лінії: 0, 1, невизначеність X або Z",
        enDesc: "Displays real-time 4-state digital value (0, 1, contention X, or Hi-Z)",
        keywords: "logic probe state monitor пробник логічний стан",
    },
    SEVEN_SEG: {
        ukTitle: "Семисегментний індикатор",
        enTitle: "7-Segment LED Display",
        ukDesc: "Індикатор із прямим керуванням сегментами A…G (спільний катод або анод)",
        enDesc: "Direct segment-driven A–G 7-segment display (common cathode or anode)",
        keywords: "7seg seven segment display семисегментний індикатор табло",
    },
    DECODED_7SEG: {
        ukTitle: "Семисегментний HEX-індикатор із дешифратором",
        enTitle: "Decoded 4-Bit HEX 7-Segment Display",
        ukDesc: "Автоматично відображає шістнадцяткову цифру 0…F за 4-бітним входом B3…B0",
        enDesc: "Displays hexadecimal digit 0–F directly from 4-bit binary inputs B0–B3",
        keywords: "decoded hex 7seg display декодований індикатор",
    },
    HEX_DISPLAY: {
        ukTitle: "Матричний HEX-індикатор (0…F)",
        enTitle: "Compact Hexadecimal Display (0–F)",
        ukDesc: "Компактне цифрове табло відображення 4-бітного коду 0…F",
        enDesc: "Compact 4-bit hexadecimal readout display (0–F)",
        keywords: "hex display nibble readout шістнадцятковий індикатор",
    },
    LED_BAR10: {
        ukTitle: "10-сегментна світлодіодна шкала",
        enTitle: "10-Segment LED Bargraph",
        ukDesc: "Лінійка з десяти незалежних логічних світлодіодних індикаторів",
        enDesc: "Ten-element independent digital LED bargraph array",
        keywords: "bargraph 10seg led bar шкала лінійка індикатор",
    },
    RGB_LED_DIGITAL: {
        ukTitle: "Цифровий RGB-індикатор",
        enTitle: "Digital RGB LED Indicator",
        ukDesc: "Змішує 8 базових кольорів за комбінацією логічних входів R, G, B",
        enDesc: "Three-input digital color indicator mixing R, G, and B logic channels",
        keywords: "digital rgb led color цифровий кольоровий індикатор",
    },
    LOGIC_ANALYZER_8CH: {
        ukTitle: "8-канальний логічний аналізатор",
        enTitle: "8-Channel Logic Analyzer (XLA)",
        ukDesc: "Реєструє часові діаграми цифрових ліній D0…D7 із синхронізацією за входом T",
        enDesc: "Captures 8-channel digital timing waveforms D0–D7 with trigger input T",
        keywords: "logic analyzer xla timing bus логічний аналізатор діаграми",
    },
    ADUC_OUT: {
        ukTitle: "Читання виводу порту ADuC841",
        enTitle: "ADuC841 GPIO Port Output Reader",
        ukDesc: "Зчитує логічний рівень фізичного контакту P0.0…P3.7 емульованого МК ADuC841",
        enDesc: "Reads real-time pin state from emulated ADuC841 MCU port P0.0–P3.7 into the circuit",
        keywords: "aduc841 mcu port out gpio порт вихід мікроконтролер",
    },
    ADUC_IN: {
        ukTitle: "Подача сигналу на вхід ADuC841",
        enTitle: "ADuC841 GPIO Port Input Driver",
        ukDesc: "Подає зовнішній логічний рівень схеми на контакт порту P0.0…P3.7 МК ADuC841",
        enDesc: "Drives external circuit logic level onto emulated ADuC841 MCU port pin P0.0–P3.7",
        keywords: "aduc841 mcu port in gpio порт вхід мікроконтролер",
    },
    CUSTOM: {
        ukTitle: "Користувацька інтегральна підсхема",
        enTitle: "Custom Hierarchical IC Subcircuit",
        ukDesc: "Ієрархічний модуль, зібраний користувачем із вхідними та вихідними портами",
        enDesc: "User-defined reusable hierarchical logic subcircuit block",
        keywords: "custom chip ic subcircuit мікросхема підсхема блок",
    },
};
const CATEGORY_TRANSLATIONS = {
    "Основні": { uk: "Основні пасивні", en: "Basic Passives" },
    "Джерела": { uk: "Джерела живлення", en: "Power & Signal Sources" },
    "Діоди": { uk: "Діоди", en: "Diodes" },
    "Оптоелектроніка": { uk: "Оптоелектроніка", en: "Optoelectronics" },
    "Силова електроніка": { uk: "Силова електроніка", en: "Power Electronics" },
    "Транзистори": { uk: "Транзистори", en: "Transistors" },
    "Аналогові": { uk: "Аналогові ІС", en: "Analog ICs" },
    "Електромеханіка": { uk: "Електромеханіка", en: "Electromechanical" },
    "Стабілізатори": { uk: "Стабілізатори напруги", en: "Voltage Regulators" },
    "Датчики": { uk: "Датчики", en: "Sensors & Transducers" },
    "Індикатори": { uk: "Індикатори", en: "Indicators & Displays" },
    "Вимірювальні прилади": { uk: "Вимірювальні прилади", en: "Measuring Instruments" },
    "Лабораторні прилади": { uk: "Лабораторні прилади", en: "Laboratory Instruments" },
    "ADuC841": { uk: "Інтерфейси МК ADuC841", en: "ADuC841 MCU Interfaces" },
    "Цифрові: входи": { uk: "Цифрові: входи", en: "Digital: Inputs" },
    "Цифрові: логіка": { uk: "Цифрові: вентилі", en: "Digital: Logic Gates" },
    "Цифрові: блоки": { uk: "Цифрові: вузли та тригери", en: "Digital: MSI & Flip-Flops" },
    "Власні мікросхеми": { uk: "Власні підсхеми", en: "Custom Subcircuits" },
    "Підсхеми": { uk: "Власні підсхеми", en: "Custom Subcircuits" },
};
const GROUP_TRANSLATIONS = {
    "<All groups>": { uk: "Усі групи", en: "All Groups" },
    "All Groups": { uk: "Усі групи", en: "All Groups" },
    "Усі": { uk: "Усі групи", en: "All Groups" },
    "Sources": { uk: "Джерела живлення", en: "Sources" },
    "Basic": { uk: "Основні пасивні", en: "Basic" },
    "Diodes": { uk: "Діоди й оптика", en: "Diodes" },
    "Transistors": { uk: "Транзистори", en: "Transistors" },
    "Analog": { uk: "Аналогові ІС", en: "Analog" },
    "TTL": { uk: "ТТЛ логіка (TTL)", en: "TTL" },
    "CMOS": { uk: "КМОН логіка (CMOS)", en: "CMOS" },
    "Misc Digital": { uk: "Цифрові вузли", en: "Misc Digital" },
    "Mixed": { uk: "Змішані / ADuC841", en: "Mixed / MCU" },
    "Indicators": { uk: "Індикатори та прилади", en: "Indicators & Meters" },
    "Power": { uk: "Силова електроніка", en: "Power" },
    "Misc": { uk: "Датчики та різне", en: "Sensors & Misc" },
    "ElectroMechanical": { uk: "Електромеханіка", en: "Electromechanical" },
};
const FAMILY_TRANSLATIONS = {
    "Усі": { uk: "Усі сімейства", en: "All families" },
    "<All families>": { uk: "Усі сімейства", en: "All families" },
    "<Усі сімейства>": { uk: "Усі сімейства", en: "All families" },
    "All": { uk: "Усі сімейства", en: "All families" },
    // Virtual families
    "BASIC_VIRTUAL": { uk: "Віртуальні базові", en: "Virtual basic" },
    "SOURCES_VIRTUAL": { uk: "Віртуальні джерела", en: "Virtual sources" },
    "ANALOG_VIRTUAL": { uk: "Віртуальні аналогові", en: "Virtual analog" },
    // Basic & passive families
    "RESISTOR": { uk: "Резистори", en: "Resistors" },
    "RPACK": { uk: "Резисторні збірки", en: "Resistor packs" },
    "POTENTIOMETER": { uk: "Потенціометри", en: "Potentiometers" },
    "VARIABLE_RESISTOR": { uk: "Змінні резистори", en: "Variable resistors" },
    "CAPACITOR": { uk: "Конденсатори", en: "Capacitors" },
    "CAP_ELECTROLIT": { uk: "Електролітичні конденсатори", en: "Electrolytic capacitors" },
    "VARIABLE_CAPACITOR": { uk: "Змінні конденсатори", en: "Variable capacitors" },
    "INDUCTOR": { uk: "Індуктивності", en: "Inductors" },
    "VARIABLE_INDUCTOR": { uk: "Змінні котушки", en: "Variable inductors" },
    "TRANSFORMER": { uk: "Трансформатори", en: "Transformers" },
    "SWITCH": { uk: "Перемикачі та кнопки", en: "Switches" },
    "RELAY": { uk: "Реле", en: "Relays" },
    // Sources
    "POWER_SOURCES": { uk: "Джерела живлення", en: "Power sources" },
    "CONTROLLED_SOURCES": { uk: "Керовані джерела", en: "Controlled sources" },
    // Diodes & opto
    "DIODE": { uk: "Діоди", en: "Diodes" },
    "ZENER": { uk: "Стабілітрони", en: "Zener diodes" },
    "SCHOTTKY_DIODE": { uk: "Діоди Шотткі", en: "Schottky diodes" },
    "FWB": { uk: "Діодні мости", en: "Bridge rectifiers" },
    "LED": { uk: "Світлодіоди", en: "LEDs" },
    "PHOTODIODE": { uk: "Фотодіоди", en: "Photodiodes" },
    "OPTOELECTRONICS": { uk: "Оптоелектроніка", en: "Optoelectronics" },
    // Transistors
    "BJT_NPN": { uk: "Біполярні NPN", en: "BJT NPN" },
    "BJT_PNP": { uk: "Біполярні PNP", en: "BJT PNP" },
    "DARLINGTON_NPN": { uk: "Дарлінгтон NPN", en: "Darlington NPN" },
    "DARLINGTON_PNP": { uk: "Дарлінгтон PNP", en: "Darlington PNP" },
    "MOS_ENH_N": { uk: "Польові N-MOSFET", en: "N-channel MOSFET" },
    "MOS_ENH_P": { uk: "Польові P-MOSFET", en: "P-channel MOSFET" },
    "JFET_N": { uk: "Польові N-JFET", en: "N-channel JFET" },
    "JFET_P": { uk: "Польові P-JFET", en: "P-channel JFET" },
    // Analog ICs
    "OPAMP": { uk: "Операційні підсилювачі", en: "Operational amplifiers" },
    "COMPARATOR": { uk: "Компаратори", en: "Comparators" },
    "INST_AMP": { uk: "Інструментальні підсилювачі", en: "Instrumentation amplifiers" },
    "SCHMITT_TRIGGER": { uk: "Тригери Шмітта", en: "Schmitt triggers" },
    "TIMER": { uk: "Таймери", en: "Timers" },
    "ANALOG_SWITCH": { uk: "Аналогові ключі", en: "Analog switches" },
    // Digital & MCU
    "74HC": { uk: "Серія 74HC", en: "74HC series" },
    "74LS": { uk: "Серія 74LS", en: "74LS series" },
    "CD4000": { uk: "Серія CD4000", en: "CD4000 series" },
    "ВХОДИ": { uk: "Цифрові входи", en: "Digital inputs" },
    "ЛОГІКА": { uk: "Логічні вентилі", en: "Logic gates" },
    "БЛОКИ": { uk: "Цифрові вузли", en: "Digital blocks" },
    "ADuC841": { uk: "Порти ADuC841", en: "ADuC841 MCU ports" },
    "DATA_CONVERTERS": { uk: "ЦАП та АЦП", en: "Data converters (ADC/DAC)" },
    // Indicators & instruments
    "INSTRUMENTS": { uk: "Вимірювальні прилади", en: "Measuring instruments" },
    "LAB_INSTRUMENTS": { uk: "Стендові прилади", en: "Bench instruments" },
    "BENCH_INSTRUMENTS": { uk: "Стендові прилади", en: "Bench instruments" },
    "SEVEN_SEGMENT": { uk: "Семисегментні індикатори", en: "Seven-segment displays" },
    "LED_BAR": { uk: "Світлодіодні шкали", en: "LED bar displays" },
    "RGB": { uk: "RGB-індикатори", en: "RGB indicators" },
    "DUAL_LED": { uk: "Двоколірні світлодіоди", en: "Dual-color LEDs" },
    // Power & regulators
    "SCR": { uk: "Тиристори (SCR)", en: "Thyristors (SCR)" },
    "TRIAC": { uk: "Симістори (TRIAC)", en: "Triacs (TRIAC)" },
    "DIAC": { uk: "Диністори (DIAC)", en: "Diacs (DIAC)" },
    "POWER_SEMICONDUCTOR": { uk: "Силові ключі", en: "Power semiconductors" },
    "VOLTAGE_REGULATOR": { uk: "Стабілізатори напруги", en: "Voltage regulators" },
    "VARIABLE_REGULATOR": { uk: "Регульовані стабілізатори", en: "Variable regulators" },
    // Sensors & electromechanical
    "TEMPERATURE": { uk: "Датчики температури", en: "Temperature sensors" },
    "MAGNETIC": { uk: "Магнітні датчики", en: "Magnetic sensors" },
    "SOUND_VIBRATION": { uk: "Звук і вібрація", en: "Sound & vibration" },
    "PRESSURE": { uk: "Датчики тиску", en: "Pressure sensors" },
    "CURRENT": { uk: "Датчики струму", en: "Current sensors" },
    "SENSORS": { uk: "Датчики", en: "Sensors" },
    "MOTOR": { uk: "Двигуни та драйвери", en: "Motors & drivers" },
    "LOADS": { uk: "Виконавчі навантаження", en: "Actuators & loads" },
};
export function translateComponentTitle(kind, fallbackUk, lang) {
    const active = lang ?? getEditorLang();
    const entry = COMPONENT_DICTIONARY[kind];
    if (entry) {
        return active === "en" ? entry.enTitle : entry.ukTitle;
    }
    return fallbackUk || kind;
}
export function translateComponentDescription(kind, fallbackUk, lang) {
    const active = lang ?? getEditorLang();
    const entry = COMPONENT_DICTIONARY[kind];
    if (entry) {
        return active === "en" ? entry.enDesc : entry.ukDesc;
    }
    return fallbackUk || "";
}
export function getBilingualSearchTerms(kind) {
    const entry = COMPONENT_DICTIONARY[kind];
    if (!entry)
        return kind.toLowerCase();
    return `${kind} ${entry.ukTitle} ${entry.enTitle} ${entry.ukDesc} ${entry.enDesc} ${entry.keywords ?? ""}`.toLowerCase();
}
export function translateCategoryName(category, lang) {
    const active = lang ?? getEditorLang();
    const trimmed = (category ?? "").trim();
    const mapped = CATEGORY_TRANSLATIONS[trimmed];
    if (mapped) {
        return active === "en" ? mapped.en : mapped.uk;
    }
    if (trimmed.startsWith("Прилади")) {
        return active === "en" ? "Bench Instruments" : "Контрольно-вимірювальні прилади";
    }
    return trimmed;
}
export function translateGroupLabel(group, lang) {
    const active = lang ?? getEditorLang();
    const trimmed = (group ?? "").trim();
    const mapped = GROUP_TRANSLATIONS[trimmed];
    if (mapped) {
        return active === "en" ? mapped.en : mapped.uk;
    }
    return trimmed;
}
const PRESERVED_ACRONYMS = new Set([
    "IC", "LED", "NPN", "PNP", "MOSFET", "JFET", "SCR", "TRIAC", "DIAC",
    "PWM", "RGB", "TTL", "CMOS", "ADC", "DAC", "MCU", "DC", "AC", "RC", "LC",
]);
function humanizeTechnicalIdentifier(raw) {
    const cleaned = raw.replace(/^<|>$/g, "").replace(/_/g, " ").replace(/\s+/g, " ").trim();
    if (!cleaned)
        return raw;
    const words = cleaned.split(" ");
    return words
        .map((word, idx) => {
        const upper = word.toUpperCase();
        if (PRESERVED_ACRONYMS.has(upper) || /^[0-9A-Z]*\d+[0-9A-Z]*$/i.test(word)) {
            return upper;
        }
        const lower = word.toLowerCase();
        return idx === 0 ? lower.charAt(0).toUpperCase() + lower.slice(1) : lower;
    })
        .join(" ");
}
export function translateFamilyLabel(family, lang) {
    const active = lang ?? getEditorLang();
    const trimmed = (family ?? "").trim();
    const mapped = FAMILY_TRANSLATIONS[trimmed];
    if (mapped) {
        return active === "en" ? mapped.en : mapped.uk;
    }
    if (trimmed.endsWith("_INSTRUMENTS")) {
        return active === "en" ? "Bench instruments" : "Стендові прилади";
    }
    if (trimmed.includes("_") || (trimmed.length > 2 && trimmed === trimmed.toUpperCase() && !PRESERVED_ACRONYMS.has(trimmed))) {
        return humanizeTechnicalIdentifier(trimmed);
    }
    return trimmed;
}
export function formatGridStepOption(stepUnits, lang) {
    const active = lang ?? getEditorLang();
    switch (stepUnits) {
        case 1:
            return active === "en" ? "Free (off-grid)" : "Вільна (без прив’язки)";
        case 5:
            return active === "en" ? "1.27 mm (0.05″)" : "1.27 мм (0.05″)";
        case 10:
            return active === "en" ? "2.54 mm (0.1″)" : "2.54 мм (0.1″)";
        case 20:
            return active === "en" ? "5.08 mm (0.2″)" : "5.08 мм (0.2″)";
        case 40:
            return active === "en" ? "10.16 mm (0.4″)" : "10.16 мм (0.4″)";
        default: {
            if (!Number.isFinite(stepUnits) || stepUnits <= 1) {
                return active === "en" ? "Free (off-grid)" : "Вільна (без прив’язки)";
            }
            const mm = Number((stepUnits * 0.254).toFixed(2));
            const inch = Number((stepUnits * 0.01).toFixed(3));
            return active === "en" ? `${mm} mm (${inch}″)` : `${mm} мм (${inch}″)`;
        }
    }
}
export function formatThemeLabel(theme, lang) {
    const active = lang ?? getEditorLang();
    switch (theme) {
        case "light":
            return active === "en" ? "Light" : "Світла";
        case "paper":
            return active === "en" ? "Warm" : "Кремова";
        case "dark":
            return active === "en" ? "Dark" : "Темна";
        default:
            return active === "en" ? "Light" : "Світла";
    }
}
