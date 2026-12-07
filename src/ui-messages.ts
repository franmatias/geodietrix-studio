const locales = {
  es: ['Inicio','Ejercicios','Estudio','Editor','Piezas','Ayuda','Glosario','Configuración','Buscar ejercicio','Cerrar buscador','Título, tema o técnica','Privacidad y datos locales','Modo presentación','Salir de presentación','Seguir mi ritmo','Encuadrar cada paso','Idioma de los controles','Tamaño de interfaz','Contraste'],
  en: ['Home','Exercises','Studio','Editor','Parts','Help','Glossary','Settings','Find an exercise','Close search','Title, topic or technique','Privacy and local data','Presentation mode','Exit presentation','Follow my pace','Fit each step','Interface language','Interface size','Contrast'],
  ca: ['Inici','Exercicis','Estudi','Editor','Peces','Ajuda','Glossari','Configuració','Cerca un exercici','Tanca el cercador','Títol, tema o tècnica','Privadesa i dades locals','Mode de presentació','Surt de la presentació','Segueix el meu ritme','Enquadra cada pas','Llengua de la interfície','Mida de la interfície','Contrast'],
  gl: ['Inicio','Exercicios','Estudo','Editor','Pezas','Axuda','Glosario','Configuración','Buscar exercicio','Pechar o buscador','Título, tema ou técnica','Privacidade e datos locais','Modo de presentación','Saír da presentación','Segue o meu ritmo','Enmarcar cada paso','Idioma da interface','Tamaño da interface','Contraste'],
  eu: ['Hasiera','Ariketak','Estudioa','Editorea','Piezak','Laguntza','Glosarioa','Ezarpenak','Bilatu ariketa','Itxi bilatzailea','Izenburua, gaia edo teknika','Pribatutasuna eta tokiko datuak','Aurkezpen modua','Irten aurkezpenetik','Jarraitu nire erritmoari','Doitu urrats bakoitza','Interfazearen hizkuntza','Interfazearen tamaina','Kontrastea'],
} as const
const keys = ['home','exercises','studio','editor','parts','help','glossary','settings','search','closeSearch','searchPlaceholder','privacy','presentation','endPresentation','follow','fitStep','language','density','contrast'] as const
export function uiMessages(locale: keyof typeof locales) {
  return Object.fromEntries(keys.map((key, index) => [key, locales[locale][index]]))
}
