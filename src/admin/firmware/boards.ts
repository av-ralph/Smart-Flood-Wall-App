import type { BoardId, Pins, SensorId } from './types';

export interface PinSpec {
  key: string;
  label: string;
  hint?: string;
  needs?: (ctx: { sensor: SensorId; gsm: boolean }) => boolean;
}

export interface Board {
  id: BoardId;
  name: string;
  short: string;
  chip: string;
  summary: string;
  core: string;             // Arduino IDE board package to install
  libraries: string[];      // Library Manager entries
  boardSelect: string;      // Tools > Board entry
  defaults: Pins;
  notes: string[];
  analogMax: number;        // ADC full scale
  gsmSerial: 'hardware' | 'software' | 'none';
  logic: string;            // signal voltage on the pins
  pinHelp: string;          // how pins are written for this board
}

const isUltrasonic = (s: SensorId) => s === 'jsn_sr04t' || s === 'hc_sr04';

export const PIN_SPECS: PinSpec[] = [
  { key: 'trig', label: 'Ultrasonic TRIG', needs: ({ sensor }) => isUltrasonic(sensor) },
  { key: 'echo', label: 'Ultrasonic ECHO', hint: 'Use a voltage divider on 3.3 V boards', needs: ({ sensor }) => isUltrasonic(sensor) },
  { key: 'float_1', label: 'Float switch 1 (lowest)', needs: ({ sensor }) => sensor === 'float_switch' },
  { key: 'float_2', label: 'Float switch 2', needs: ({ sensor }) => sensor === 'float_switch' },
  { key: 'float_3', label: 'Float switch 3 (highest)', needs: ({ sensor }) => sensor === 'float_switch' },
  { key: 'analog', label: 'Analog signal', needs: ({ sensor }) => sensor === 'pressure_analog' || sensor === 'sen18' },
  { key: 'power', label: 'Sensor power (switched)', hint: 'Powered only while reading, to slow corrosion', needs: ({ sensor }) => sensor === 'sen18' },
  { key: 'buzzer', label: 'Siren / buzzer' },
  { key: 'gsm_rx', label: 'SIM800L TX → board RX', needs: ({ gsm }) => gsm },
  { key: 'gsm_tx', label: 'SIM800L RX ← board TX', needs: ({ gsm }) => gsm },
];

export const BOARDS: Board[] = [
  {
    id: 'esp32',
    name: 'ESP32 DevKit',
    short: 'ESP32',
    chip: 'ESP32-WROOM-32',
    summary: 'Wi-Fi built in, two hardware serials, HTTPS. The easiest choice.',
    core: 'esp32 by Espressif Systems',
    libraries: ['ArduinoJson'],
    boardSelect: 'ESP32 Dev Module',
    defaults: { trig: 5, echo: 18, float_1: 32, float_2: 33, float_3: 25, analog: 34, buzzer: 14, gsm_rx: 16, gsm_tx: 17 },
    notes: ['ECHO from a 5 V sensor needs a 1 kΩ / 2 kΩ divider to GPIO18.', 'GPIO34–39 are input only; good for the pressure sensor.'],
    analogMax: 4095,
    gsmSerial: 'hardware',
    logic: '3.3 V',
    pinHelp: 'GPIO numbers. 6–11 run the flash; 34–39 are input only; the pressure sensor needs 32–39.',
  },
  {
    id: 'esp8266',
    name: 'NodeMCU / Wemos D1 (ESP8266)',
    short: 'NodeMCU',
    chip: 'ESP8266',
    summary: 'Cheap Wi-Fi board with HTTPS. One analog pin, 0–1 V.',
    core: 'esp8266 by ESP8266 Community',
    libraries: ['ArduinoJson'],
    boardSelect: 'NodeMCU 1.0 (ESP-12E Module)',
    defaults: { trig: 'D5', echo: 'D6', float_1: 'D5', float_2: 'D6', float_3: 'D0', analog: 'A0', buzzer: 'D8', gsm_rx: 'D7', gsm_tx: 'D4' },
    notes: ['A0 reads 0–1 V on bare modules (0–3.3 V on NodeMCU): scale the pressure sensor with a divider.', 'Avoid D3, D4 and D8 for inputs: they decide the boot mode.'],
    analogMax: 1023,
    gsmSerial: 'software',
    logic: '3.3 V',
    pinHelp: 'Pins as printed on the board (D5) or GPIO numbers (14). A0 is the only analog pin.',
  },
  {
    id: 'uno_r4_wifi',
    name: 'Arduino Uno R4 WiFi',
    short: 'Uno R4 WiFi',
    chip: 'RA4M1 + ESP32-S3',
    summary: 'Uno form factor with Wi-Fi and HTTPS. 5 V pins, no divider needed.',
    core: 'Arduino UNO R4 Boards',
    libraries: ['ArduinoJson', 'ArduinoHttpClient'],
    boardSelect: 'Arduino UNO R4 WiFi',
    defaults: { trig: 9, echo: 10, float_1: 2, float_2: 3, float_3: 4, analog: 'A0', buzzer: 6, gsm_rx: 0, gsm_tx: 1 },
    notes: ['The SIM800L uses Serial1 on pins 0 and 1.', 'Update the Wi-Fi module firmware once from the IDE if HTTPS fails.'],
    analogMax: 1023,
    gsmSerial: 'hardware',
    logic: '5 V',
    pinHelp: 'Digital 0–13 or A0–A5. Pins 0 and 1 are Serial1, used by the SIM800L.',
  },
  {
    id: 'mkr_wifi_1010',
    name: 'Arduino MKR WiFi 1010 / Nano 33 IoT',
    short: 'MKR 1010',
    chip: 'SAMD21 + NINA-W102',
    summary: 'Small, low power, HTTPS through the WiFiNINA module. 3.3 V pins.',
    core: 'Arduino SAMD Boards (32-bits ARM Cortex-M0+)',
    libraries: ['ArduinoJson', 'ArduinoHttpClient', 'WiFiNINA'],
    boardSelect: 'Arduino MKR WiFi 1010',
    defaults: { trig: 6, echo: 7, float_1: 0, float_2: 1, float_3: 2, analog: 'A1', buzzer: 5, gsm_rx: 13, gsm_tx: 14 },
    notes: ['3.3 V logic: put a divider on ECHO.', 'The SIM800L uses Serial1 on pins 13 and 14.'],
    analogMax: 1023,
    gsmSerial: 'hardware',
    logic: '3.3 V',
    pinHelp: 'Digital 0–14 or A0–A6.',
  },
  {
    id: 'pico_w',
    name: 'Raspberry Pi Pico W',
    short: 'Pico W',
    chip: 'RP2040 + CYW43439',
    summary: 'Wi-Fi with the Arduino-Pico core. 3.3 V pins, three analog inputs.',
    core: 'Raspberry Pi Pico/RP2040 by Earle F. Philhower',
    libraries: ['ArduinoJson'],
    boardSelect: 'Raspberry Pi Pico W',
    defaults: { trig: 2, echo: 3, float_1: 10, float_2: 11, float_3: 12, analog: 26, buzzer: 8, gsm_rx: 5, gsm_tx: 4 },
    notes: ['3.3 V logic: put a divider on ECHO.', 'The SIM800L uses Serial2 on GP4 (TX) and GP5 (RX).'],
    analogMax: 4095,
    gsmSerial: 'hardware',
    logic: '3.3 V',
    pinHelp: 'GP numbers (GP4), 0–22 and 26–28. Only GP26–28 read analog.',
  },
  {
    id: 'uno_esp01',
    name: 'Arduino Uno / Mega + ESP-01',
    short: 'Uno + ESP-01',
    chip: 'ATmega328P + ESP8266',
    summary: 'A classic Uno does the sensing; an ESP-01 sends the data. Two sketches.',
    core: 'Arduino AVR Boards, and esp8266 for the ESP-01',
    libraries: ['ArduinoJson'],
    boardSelect: 'Arduino Uno, then Generic ESP8266 Module for the ESP-01',
    defaults: { trig: 9, echo: 10, float_1: 4, float_2: 5, float_3: 11, analog: 'A0', buzzer: 6, esp_rx: 2, esp_tx: 3, gsm_rx: 12, gsm_tx: 13 },
    notes: ['Flash the ESP-01 with its own sketch (it carries the Wi-Fi and HTTPS).', 'Uno TX → ESP-01 RX needs a divider (ESP-01 is 3.3 V). Power the ESP-01 from a 3.3 V regulator, not the Uno pin.'],
    analogMax: 1023,
    gsmSerial: 'software',
    logic: '5 V',
    pinHelp: 'Digital 0–13 on an Uno (0–53 on a Mega), or A0–A5. Keep 0 and 1 free for USB.',
  },
  {
    id: 'custom',
    name: 'Other board or gateway',
    short: 'Other',
    chip: 'Any',
    summary: 'Anything that can send an HTTPS POST: a Raspberry Pi, a LoRa gateway, an LTE modem.',
    core: '—',
    libraries: [],
    boardSelect: '—',
    defaults: { trig: '', echo: '', float_1: '', float_2: '', float_3: '', analog: '', buzzer: '', gsm_rx: '', gsm_tx: '' },
    notes: ['Use the HTTP request shown on the Connect tab. Any language works.'],
    analogMax: 1023,
    gsmSerial: 'none',
    logic: '—',
    pinHelp: 'Any. Your own code reads the sensor and sends the request.',
  },
];

export const SENSORS: { id: SensorId; name: string; summary: string }[] = [
  { id: 'jsn_sr04t', name: 'JSN-SR04T waterproof ultrasonic', summary: 'Mounted above the water, looking down. Reads 25–450 cm.' },
  { id: 'hc_sr04', name: 'HC-SR04 ultrasonic', summary: 'For a dry, covered test rig. Not waterproof.' },
  { id: 'float_switch', name: 'Three float switches', summary: 'Three fixed heights. Simple and reliable, no in-between values.' },
  { id: 'pressure_analog', name: 'Submersible pressure sensor (analog)', summary: 'Sits on the bed; 0.5–4.5 V signal. Calibrate two points.' },
  { id: 'sen18', name: 'SEN18 / HW-038 analog water-level sensor', summary: 'Exposed traces; senses about 4 cm. Switched power slows corrosion. For a small test wall.' },
];

export const board = (id: BoardId) => BOARDS.find((b) => b.id === id) ?? BOARDS[BOARDS.length - 1];
export const sensorName = (id: SensorId) => SENSORS.find((s) => s.id === id)?.name ?? id;

export function pinsFor(boardId: BoardId, sensor: SensorId, gsm: boolean): PinSpec[] {
  const specs = PIN_SPECS.filter((p) => !p.needs || p.needs({ sensor, gsm }));
  if (boardId === 'uno_esp01') {
    specs.push({ key: 'esp_rx', label: 'ESP-01 TX → Uno pin' }, { key: 'esp_tx', label: 'ESP-01 RX ← Uno pin', hint: 'Through a 1 kΩ / 2 kΩ divider' });
  }
  return specs;
}
