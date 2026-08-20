/**
 * seedSpanishTemplate.mjs — write Spanish translations onto every
 * pdi_template_items doc: itemText_es, category_es, subcategory_es.
 *
 * The translations below are neutral Latin American Spanish (es-419) with
 * Peruvian shop vocabulary where it differs (llantas, tomacorrientes,
 * refrigeradora, gata). They were machine-authored against the live text on
 * 2026-08-20 and MUST be reviewed by a bilingual Team Member; correct any
 * entry here and re-run with --apply, or edit directly in the Template page.
 *
 * English remains the canonical text: reports and grouping keys always use
 * the base fields. The _es fields are display-only.
 *
 * Usage:
 *   node scripts/seedSpanishTemplate.mjs            # dry run
 *   node scripts/seedSpanishTemplate.mjs --apply    # write
 */

import admin from 'firebase-admin';

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'roa-delivery';
const APPLY = process.argv.includes('--apply');

admin.initializeApp({
  credential: admin.credential.applicationDefault(),
  projectId: PROJECT_ID,
});
const db = admin.firestore();

const CATEGORY_ES = {
  'Charging':        'Carga',
  'Chassis':         'Chasis',
  'Compartment':     'Compartimientos',
  'Cosmetic':        'Estética',
  'Electrical':      'Eléctrico',
  'Exterior':        'Exterior',
  'Home':            'Interior',
  'LP System':       'Gas LP',
  'Monitor':         'Monitor',
  'OEM Accessory':   'Accesorios OEM',
  'Prepickup Check': 'Previo al recojo',
  'Storage':         'Almacenamiento',
  'Structural':      'Estructura',
  'Water System':    'Sistema de agua',
};

const SUBCATEGORY_ES = {
  '1 Piece Fiberglass Shower': 'Ducha de fibra de vidrio',
  '30A Power Plug':            'Enchufe de 30A',
  'Accessory Tote':            'Caja de accesorios',
  'Annex':                     'Anexo',
  'Appliance':                 'Equipos',
  'Bathroom':                  'Baño',
  'Black/Grey Drain':          'Drenaje negro/gris',
  'Blue Box':                  'Caja azul',
  'Brakes':                    'Frenos',
  'Bunk Bed':                  'Literas',
  'Cassette Toilet':           'Inodoro de casete',
  'Charging':                  'Carga',
  'City Water':                'Agua de red',
  'Cleanliness':               'Limpieza',
  'Compartment':               'Compartimiento',
  'Cosmetic':                  'Estética',
  'Electric Awning':           'Toldo eléctrico',
  'Electrical':                'Eléctrico',
  'Entry Door':                'Puerta de entrada',
  'Entry Door Steps':          'Escalones de entrada',
  'Exterior Dropdown Tray':    'Bandeja exterior abatible',
  'Exterior Lights':           'Luces exteriores',
  'Finishes':                  'Acabados',
  'Interior Cabinets':         'Gabinetes interiores',
  'Interior Lights':           'Luces interiores',
  'Interior Main Lights':      'Luces principales',
  'Interior Outlets':          'Tomacorrientes interiores',
  'Interior Reading Lights':   'Luces de lectura',
  'Inverter':                  'Inversor',
  'License Plate Cover':       'Portaplaca',
  'LP Tank Compartment':       'Compartimiento de tanques de gas',
  'Main Bed':                  'Cama principal',
  'Monitor':                   'Monitor',
  'Nautilus Compartment':      'Compartimiento Nautilus',
  'Outdoor Quick Connects':    'Conexiones rápidas exteriores',
  'Outlet':                    'Tomacorrientes',
  'Outside Kitchen':           'Cocina exterior',
  'Outside Kitchen Sink':      'Lavadero de cocina exterior',
  'Radio and Sound System':    'Radio y sonido',
  'Roof':                      'Techo',
  'Roof Components':           'Componentes del techo',
  'Shore':                     'Corriente externa',
  'Shower':                    'Ducha',
  'Skylight':                  'Claraboya',
  'Software':                  'Software',
  'Solar':                     'Solar',
  'Spare Key':                 'Llave de repuesto',
  'Storage Compartment':       'Compartimiento de almacenamiento',
  'Suspension':                'Suspensión',
  'Tank Sensor':               'Sensor de tanques',
  'Tires':                     'Llantas',
  'Tongue Garden Hose Spigot': 'Grifo de manguera en la lanza',
  'Toolbox':                   'Caja de herramientas',
  'Trailer Tongue':            'Lanza del remolque',
  'Transit Lights':            'Luces de tránsito',
  'Underside':                 'Parte inferior',
  'Victron':                   'Victron',
  'Water Fill':                'Llenado de agua',
  'Water Heater Compartment':  'Compartimiento del calentador',
  'Water Supply':              'Suministro de agua',
  'Window':                    'Ventanas',
  'Winter':                    'Invierno',
};

// Reused sentences (identical English on several items).
const LIGHTS_OK   = 'Todas las luces correspondientes encienden bien y los interruptores/controles funcionan como se espera.';
const HARDWARE_OK = 'Todos los soportes, tornillos, remaches y anclajes están presentes, ajustados y firmes.';
const CONTROLS_OK = 'Los controles eléctricos, interruptores, indicadores y funciones eléctricas operan correctamente.';
const NO_DAMAGE   = 'Sin daños visibles, rayones, grietas ni defectos estéticos.';

const ITEM_ES = {
  'OcCpKo2DtN7ZiTnLIxJJ': 'Insertos negros de caja para los escalones de entrada',
  'UPDI-0001': 'El enchufe de corriente externa está fijado con remaches o tornillos y sellado',
  'UPDI-0002': 'El enchufe de corriente externa tiene la luz indicadora funcionando (si la tiene) y da corriente al conectarlo',
  'UPDI-0004': 'Los modos, controles y ventilador del aire acondicionado funcionan y enfría bien.',
  'UPDI-0005': 'El aire acondicionado no tiene daños visibles, rayones, grietas ni defectos estéticos.',
  'UPDI-0006': LIGHTS_OK,
  'UPDI-0008': CONTROLS_OK,
  'UPDI-0009': 'Herramienta manual del toldo presente.',
  'UPDI-0011': 'Tela del toldo instalada/fijada correctamente. Sin filtraciones/daños/defectos',
  'UPDI-0014': LIGHTS_OK,
  'UPDI-0015': HARDWARE_OK,
  'UPDI-0018': 'La refrigeradora interior enciende, enfría bien y los ajustes funcionan correctamente',
  'UPDI-0021': HARDWARE_OK,
  'UPDI-0023': CONTROLS_OK,
  'UPDI-0024': 'Los tomacorrientes interiores tienen corriente con energía externa y con el inversor.',
  'UPDI-0025': 'Los tomacorrientes están firmes, sin daños y dan la corriente adecuada.',
  'UPDI-0028': LIGHTS_OK,
  'UPDI-0029': 'Inversor/cargador funcional, bien instalado y fijado. Probar con y sin corriente externa.',
  'UPDI-0032': 'El microondas funciona bien. Instalado correctamente y bien fijado',
  'UPDI-0034': 'Radio y sistema de sonido funcionando. Sin daños/defectos visibles.',
  'UPDI-0037': 'Bien instalada, sin daños/defectos, y sellada con prueba de filtración.',
  'UPDI-0038': LIGHTS_OK,
  'UPDI-0040': 'El Garmin funciona y está actualizado. Red Pause disponible. App de controles del RV funcional',
  'UPDI-0043': 'Sensor de nivel de tanques funcional/preciso. Sin daños/defectos',
  'UPDI-0046': LIGHTS_OK,
  'UPDI-0049': 'Los componentes del sistema Victron están actualizados. Bien fijados/instalados. Sin daños/defectos.',
  'UPDI-0050': 'Los interruptores de los calentadores de tanque funcionan bien.',
  'UPDI-0051': 'Calefacción instalada/fijada correctamente. Prueba de funcionamiento de 20 minutos.',
  'UPDI-0055': 'La cocina (estufa) enciende bien. Instalada/fijada correctamente. Sin daños/defectos',
  'UPDI-0056': 'El horno/horno de convección interior enciende/calienta bien y está instalado/fijado sin daños/defectos.',
  'UPDI-0057': 'Enciende bien. Instalado/fijado correctamente. Sin defectos/daños',
  'UPDI-0058': 'Los tanques de gas LP están presentes y bien asegurados. Sin daños/defectos.',
  'UPDI-0059': 'Regulador de gas y mangueras (pigtails) presentes y funcionales, sin daños/defectos. Sin fugas.',
  'UPDI-0063': 'La ducha no tiene daños visibles, rayones, grietas ni defectos estéticos. Bien sellada.',
  'UPDI-0065': 'El anexo está presente: postes, lona, ducha y postes de ducha. Sin daños/defectos',
  'UPDI-0066': 'El lavatorio/ducha del baño fluye y drena bien. Grifería sin daños/defectos.',
  'UPDI-0070': 'La caja (tote) está presente',
  'UPDI-0071': 'La puerta abre/cierra bien. Instalada correctamente/fijada. Sin daños/defectos',
  'UPDI-0072': 'La puerta no tiene daños visibles, rayones, grietas ni defectos estéticos.',
  'UPDI-0074': 'Los escalones están instalados/fijados correctamente. Sin daños/defectos.',
  'UPDI-0077': 'Bandeja abatible instalada/fijada correctamente. Sin daños/defectos. Los seguros funcionan bien.',
  'UPDI-0079': 'El interior no tiene daños visibles, rayones, grietas ni defectos estéticos.',
  'UPDI-0080': 'Seguros, pestillos y manijas operan correctamente y cierran bien. Gabinetes/cajones alineados.',
  'UPDI-0084': 'El colchón no tiene daños/defectos',
  'UPDI-0086': 'La suspensión de aire MORryde infla/desinfla correctamente. Sin daños/defectos. Mantiene presión por 24 horas.',
  'UPDI-0088': 'El grifo de la cocina exterior fluye/drena bien. Sin daños/defectos.',
  'UPDI-0091': 'Todas las puertas de compartimientos instaladas correctamente. Pestillos/seguros funcionales. Sin daños/defectos',
  'UPDI-0092': NO_DAMAGE,
  'UPDI-0094': 'Techo bien sellado, sin filtraciones ni daños/defectos visibles',
  'UPDI-0096': 'Paneles solares instalados/limpios/fijados correctamente.',
  'UPDI-0097': 'Controlador de carga solar instalado/fijado correctamente. Actualizado y funcionando como se espera. Conexiones probadas.',
  'UPDI-0098': 'Llanta de repuesto instalada/fijada correctamente. Sin daños/defectos y con la presión (PSI) correcta',
  'UPDI-0099': 'Presión (PSI) correcta. Sin daños/defectos',
  'UPDI-0100': 'Compartimiento de almacenamiento delantero instalado/fijado correctamente con seguro/pestillo funcional. Sin daños/defectos',
  'UPDI-0101': 'Gata de la lanza instalada/fijada correctamente. Sin daños/defectos. Funciona bien.',
  'UPDI-0102': 'Enganche del remolque instalado correctamente/fijado/torqueado. Sin daños/defectos.',
  'UPDI-0103': 'Conector Anderson DC/DC instalado/fijado correctamente. Sin daños/defectos',
  'UPDI-0105': HARDWARE_OK,
  'UPDI-0108': 'Suspensión y ejes instalados correctamente/fijados. Sin daños/defectos/óxido.',
  'UPDI-0116': 'Los tanques negro/gris drenan y se enjuagan correctamente.',
  'UPDI-0118': 'Casete instalado correctamente. Las luces indicadoras funcionan bien',
  'UPDI-0120': 'La bomba de agua funciona y presuriza bien. Instalada/fijada y sin fugas',
  'UPDI-0121': 'La cocina abre/cierra/desliza/extiende con suavidad y traba/ajusta como debe.',
  'UPDI-0122': 'Compartimiento Nautilus sellado en la base/lados. Los selectores eligen la posición correcta',
  'UPDI-0124': NO_DAMAGE,
  'UPDI-0125': 'La manguera de conexión rápida conecta sin fugas/daños/defectos',
  'UPDI-0129': 'Grifo instalado/fijado correctamente',
  'UPDI-0131': 'Ducha/rociador exterior instalado/fijado correctamente. Sin fugas/daños/defectos',
  'UPDI-0133': 'Los tanques de agua fresca llenan con normalidad. Sin fugas, daños ni defectos.',
  'UPDI-0134': 'No hay fugas de agua durante la operación ni en la prueba de presión.',
  'UPDI-0137': 'Filtro del calentador de agua instalado. La puerta del compartimiento no tiene daños/defectos',
  'UPDI-0138': 'El calentador de agua opera con normalidad y alcanza el rendimiento/ajustes esperados. Prueba de 20 minutos.',
  'UPDI-0141': 'Llaves de repuesto presentes',
  'UPDI-0142': 'Cable de corriente externa (30 amperios)',
  'UPDI-0143': 'El monitor de baterías muestra el estado de carga (SOC) correcto',
  'UPDI-0144': 'Baterías cargando con corriente externa. Inversor/carga configurado correctamente',
  'UPDI-0145': 'Las paredes exteriores/calcomanías no tienen daños/defectos',
  'UPDI-0146': 'El interior está limpio. La ropa de cama está presente. Sin defectos',
  'UPDI-0147': 'Tomacorrientes emergentes/USB funcionales. Sin daños/defectos.',
  'UPDI-0148': 'La aspiradora funciona bien. Entrada fijada/instalada correctamente.',
  'UPDI-0149': 'Panel de control Truma instalado/fijado correctamente. Configurado para los equipos correspondientes.',
  'UPDI-0150': 'Las ventanas no tienen grietas/defectos/rayones visibles.',
  'UPDI-0151': 'Los pestillos/pistones de las ventanas funcionan, sin daños/defectos.',
  'UPDI-0152': 'Tapas de drenaje de tanques (a veces)',
  'UPDI-0153': '2 cuñas para ruedas',
  'UPDI-0154': 'Pin D035 con llave',
  'UPDI-0155': 'Barra de fuerza con dado de 21 mm',
  'UPDI-0156': 'Filtro eléctrico Aquago',
  'UPDI-0157': 'Base del microondas (a veces)',
  'UPDI-0158': 'Funda(s) de llanta de repuesto',
  'UPDI-0159': 'Candado de enganche',
  'UPDI-0160': 'Soporte y cable de la pantalla de cámara de retroceso',
  'UPDI-0161': 'Spray antióxido y kit de rodamientos (tapa guardapolvo, 2 tapas plásticas de rodamiento, 2 tuercas castillo, 2 tuercas de rueda, 2 espárragos, 2 pasadores)',
  'UPDI-0162': 'Folleto de documentación en cuero (diagrama de postes adentro)',
  'UPDI-0163': '4 estacas de toldo',
  'UPDI-0164': '4 correas, colgadores de toldo y herramienta de lona verde',
  'UPDI-0165': 'Tapete de entrada',
  'UPDI-0166': 'Control remoto de la radio',
  'UPDI-0167': 'Soportes de la manivela del toldo',
  'UPDI-0168': 'Bolsa del control del TV (cables extra)',
  'UPDI-0169': 'TV presente, sin daños/defectos y totalmente funcional',
  'UPDI-0170': 'Paneles solares portátiles (si aplican) presentes, sin daños/defectos. Probados y funcionales',
  'UPDI-0171': 'Escalera de literas presente. Los colchones de las literas no tienen daños/defectos',
  'UPDI-0173': 'Todos los cojines presentes sin daños/defectos. Velcro instalado.',
  'UPDI-0174': 'Revisar el funcionamiento de los frenos y del freno de estacionamiento si lo tiene.',
  'nYd0fe5kuf9f0q1VlT0Q': '¿El portaplaca tiene la marca ROA?',
  'rbRtd2pPTZP2DA4FXyDV': 'Baterías completamente cargadas, conexiones de cables desconectadas, baterías removidas y agregadas solo con Bluetooth. Sistema actualizado con la última versión',
};

const snap = await db.collection('pdi_template_items').get();
let updated = 0;
const missing = [];

for (const doc of snap.docs) {
  const data = doc.data();
  const itemEs = ITEM_ES[doc.id];
  if (!itemEs) {
    missing.push(`${doc.id}: ${data.itemText}`);
    continue;
  }
  const updates = {
    itemText_es:    itemEs,
    category_es:    CATEGORY_ES[data.category] ?? null,
    subcategory_es: SUBCATEGORY_ES[data.subcategory] ?? null,
  };
  updated++;
  console.log(`\n${doc.id} [${data.category} · ${data.subcategory}]`);
  console.log(`  en: ${data.itemText}`);
  console.log(`  es: ${updates.itemText_es}`);
  if (APPLY) {
    await doc.ref.update({
      ...updates,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedBy: 'seedSpanishTemplate.mjs',
    });
  }
}

if (missing.length) {
  console.log(`\n!! ${missing.length} items have NO translation (add them to ITEM_ES):`);
  for (const m of missing) console.log(`   ${m}`);
}
console.log(`\n${updated} of ${snap.size} template items ${APPLY ? 'updated' : 'would be updated (dry run, nothing written)'}.`);
