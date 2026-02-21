export const bi = (ru: string, de: string) => `${ru} / ${de}`;

export const T = {
  appTitle: bi("Smart Steg PRO", "Smart Steg PRO"),
  subtitle: bi("Lagerverwaltung Kran-Gestell", "Lagerverwaltung Kran-Gestell"),

  roleAdmin: bi("Админ", "Admin"),
  roleVersorger: bi("Кладовщик", "Versorger"),
  rolePlanner: bi("Планировщик", "Planer"),
  roleInspect: bi("Осмотр", "Ansicht"),

  tabStorage: bi("Склад", "Lager"),
  tabPlanner: bi("Планировщик", "Planung"),
  tabOrders: bi("Заказы", "Aufträge"),
  tabProfiles: bi("Профили", "Profile"),
  tabImport: bi("Импорт", "Import"),
  tabAccount: bi("Аккаунт", "Konto"),

  refresh: bi("Обновить", "Aktualisieren"),
  save: bi("Сохранить", "Speichern"),
  cancel: bi("Отмена", "Abbrechen"),
  ok: bi("ОК", "OK"),
  shortage: bi("НЕ ХВАТАЕТ", "Fehlmenge"),
  status: bi("Статус", "Status"),

  row: bi("Ряд", "Reihe"),
  floor: bi("Этаж", "Etage"),
  slot: bi("Ячейка", "Slot"),
  content: bi("Содержимое", "Inhalt"),

  artikel: bi("Артикул", "Artikel"),
  length: bi("Длина (мм)", "Länge (mm)"),
  qty: bi("Количество (STCK)", "Menge (STCK)"),
  date: bi("Дата", "Datum"),
  note: bi("Примечание", "Notiz"),

  supplier: bi("Поставщик", "Lieferant"),
  palette: bi("Палета", "Palette"),
  order: bi("Заказ", "Bestellung"),

  label: bi("Этикетка", "Label"),
  labelScan: bi("Скан/Фото этикетки", "Label Scan"),
  labelOk: bi("Фото этикетки принято", "Label photo ok"),

  add: bi("ПРИХОД", "ADD"),
  ret: bi("ВОЗВРАТ", "RETURN"),
  nw: bi("НОВЫЙ", "NEW"),
  move: bi("ПЕРЕМЕСТИТЬ", "MOVE"),
  produce: bi("В ПРОИЗВОДСТВО €", "IN PRODUKTION €"),
  confirm: bi("ПОДТВЕРДИТЬ", "BESTÄTIGEN"),

  createOrder: bi("Создать заказ", "Auftrag erstellen"),
  currentProduction: bi("Текущее производство", "Aktuelle Produktion"),
  shift: bi("Смена", "Schicht"),
  shiftMorning: bi("Утренняя", "Früh"),
  shiftDay: bi("Дневная", "Spät"),
  shiftNight: bi("Ночная", "Nacht"),
  etaSwitch: bi("Время до смены профиля (мин)", "Zeit bis Profilwechsel (Min)"),

  importInventory: bi("Импорт базы склада (CSV)", "Lagerbestand import (CSV)"),
  importProfiles: bi("Импорт профилей (XLSX)", "Profile import (XLSX)"),
  importToFirestore: bi("Импортировать в Firestore", "In Firestore importieren"),
  reset: bi("Очистить", "Leeren"),

  login: bi("Войти", "Anmelden"),
  logout: bi("Выйти", "Abmelden"),
  email: bi("Email", "Email"),
  password: bi("Пароль", "Passwort"),

  noMix: bi("Запрещено слово Mix/mix", "Mix/mix ist verboten"),
  lastPhotoRule: bi("Приоритет последнего фото", "Letztes Foto hat Priorität"),
  emptyFloorRule: bi("Правило пустого этажа", "Leeres-Etage-Regel"),
};