import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import dayjs from 'dayjs';
import 'dayjs/locale/es';

/**
 * UI-chrome internationalization (Phase 1). English and neutral Latin
 * American Spanish. This covers everything the app itself says; checklist
 * item text is data and gets its own per-template translation (Phase 2).
 *
 * The choice persists per device in localStorage. It cannot ride on the
 * user profile yet: the shared project's Firestore rules only allow a user
 * to self-update lastLoginAt, so profile-level language needs a rules
 * change coordinated with the other apps first.
 *
 * dayjs follows the language so formatted dates ("Aug 20, 2026") read
 * naturally in both.
 */

const STORAGE_KEY = 'roa-pdi-lang';

const resources = {
  en: {
    translation: {
      nav: {
        dashboard: 'Dashboard',
        newPdi: 'New PDI',
        template: 'Template',
        users: 'Users',
        analytics: 'Analytics',
        shopFloor: 'Shop floor',
        office: 'Office',
      },
      menu: {
        lightMode: 'Light mode',
        darkMode: 'Dark mode',
        signOut: 'Sign out',
        switchLanguage: 'Español',
      },
      offline: {
        rail: 'Offline — changes will sync',
        bar: 'Offline — will sync',
      },
      login: {
        caption: 'Pre-Delivery Inspection',
        prompt: 'Sign in with your rvsofamerica.com Google account to continue.',
        signIn: 'Sign in with Google',
      },
      status: {
        not_started: 'Not Started',
        in_progress: 'In Progress',
        paused: 'Paused',
        completed: 'Completed',
        unable_to_complete: 'Unable to Complete',
      },
      transition: {
        in_progress: 'Start PDI',
        paused: 'Pause',
        completed: 'Mark Complete',
        unable_to_complete: 'Unable to Complete',
        reopen: 'Reopen PDI',
      },
      dashboard: {
        title: 'Dashboard',
        allInspections: 'All inspections',
        yourAssigned: 'Your assigned inspections',
        search: 'Search by RO number…',
        searchAria: 'Search by RO number',
        stats: { total: 'total', inProgress: 'in progress', paused: 'paused', completed: 'completed', fails: 'fails' },
        filters: { all: 'All', unable: 'Unable', button: 'Filters', status: 'Status', manufacturer: 'Manufacturer' },
        groups: { inTheBay: 'In the bay', waiting: 'Waiting to start', finished: 'Finished' },
        evaluated: '{{evaluated}} / {{total}} evaluated',
        passRate: '{{rate}}% pass',
        failCount: '{{count}} fail',
        loadError: 'Failed to load PDIs. Check your connection.',
        emptyCreate: 'No PDIs yet. Create one to get started.',
        emptyAssigned: 'No PDIs assigned to you yet.',
        emptyFiltered: 'No PDIs match the current filters.',
      },
      detail: {
        noticeNotStarted: 'This PDI hasn’t been started yet. Press Change Status → Start PDI to begin.',
        noticePaused: 'PDI is paused. Resume to continue recording time and making changes.',
        noticeCompleted: 'This PDI is complete. Items are read-only.',
        noticeUnable: 'This PDI is marked unable to complete. Items are read-only.',
        itemsEvaluated: '{{evaluated}} of {{total}} items evaluated',
        passCount: '{{count}} pass',
        failCount: '{{count}} fail',
        changeStatus: 'Change Status',
        deletePdi: 'Delete PDI',
        checklist: 'Checklist',
        remaining: 'Remaining {{count}}',
        jumpTitle: 'Jump to section',
        remainingCount: '{{count}} remaining',
        allEvaluated: 'Every item has been evaluated.',
        showAll: 'Show all items',
        deleteTitle: 'Delete this PDI?',
        deleteBody: 'RO {{ro}} and its {{count}} inspection items, photos, and reports will be permanently deleted.',
        deleteAnalytics: 'Its contribution to analytics will also be reversed.',
        deleteFinal: 'This cannot be undone.',
        deleting: 'Deleting…',
        errorDelete: 'Delete failed. Please try again.',
        errorTransition: 'Status update failed. Please try again.',
        notFound: 'PDI not found.',
        back: 'Back to Dashboard',
        show: 'Show',
        order: 'Order',
        filterAll: 'All items',
        filterPassed: 'Passed',
        filterFailed: 'Failed',
        filterNa: 'N/A',
        filterIncomplete: 'Incomplete',
        filterCompleted: 'Completed',
        sortChecklist: 'Checklist order',
        sortFails: 'Fails first',
        sortIncomplete: 'Incomplete first',
        noMatch: 'No items match this filter.',
        editTechnicians: 'Edit technicians',
        techsDialogTitle: 'Assigned technicians',
        techsPrimaryHint: 'Tap to add or remove. The first technician selected is the primary.',
        techsPrimary: 'Primary',
        techsAtLeastOne: 'Assign at least one technician.',
        errorTechs: 'Failed to update technicians. Please try again.',
      },
      item: {
        pass: 'Pass',
        fail: 'Fail',
        na: 'N/A',
        naActive: '✓ Not applicable',
        addNote: 'Add note',
        note: 'Note',
        notePlaceholder: 'Note',
        saveNote: 'Save note',
        saveError: 'Failed to save. Please try again.',
      },
      failDialog: {
        title: 'Mark as Fail',
        whatFailed: 'What failed?',
        photos: 'Photos',
        needPhoto: 'Add at least one photo',
        confirm: 'Mark as Fail',
      },
      accessories: {
        title: 'Accessories',
        present: 'Present',
        notPresent: 'Not Present',
        na: 'N/A',
        none: 'No accessories defined for this manufacturer.',
      },
      reports: {
        title: 'Reports',
        customer: 'Customer Report',
        internal: 'Internal Report',
        regenerate: 'Regenerate',
        regenerating: 'Regenerating…',
        generate: 'Generate Reports',
        generating: 'Generating…',
        description: 'Generate the customer-facing and internal PDF reports for this inspection.',
        notYet: 'Reports haven’t been generated for this PDI yet.',
        error: 'Failed to generate reports. Please try again.',
      },
      suggest: {
        title: 'Suggest New Item',
        intro: 'Suggest a new inspection item for the {{mfr}} template. An admin will review it.',
        category: 'Category',
        subcategory: 'Subcategory',
        none: 'None',
        item: 'Inspection Item',
        itemPlaceholder: 'Describe what should be inspected…',
        submit: 'Submit Suggestion',
        submitting: 'Submitting…',
        success: 'Suggestion submitted! An admin will review it.',
        close: 'Close',
        error: 'Failed to submit suggestion. Please try again.',
      },
      common: {
        cancel: 'Cancel',
        save: 'Save',
        saving: 'Saving…',
        clear: 'Clear',
      },
    },
  },
  es: {
    translation: {
      nav: {
        dashboard: 'Panel',
        newPdi: 'Nuevo PDI',
        template: 'Plantilla',
        users: 'Usuarios',
        analytics: 'Estadísticas',
        shopFloor: 'Taller',
        office: 'Oficina',
      },
      menu: {
        lightMode: 'Modo claro',
        darkMode: 'Modo oscuro',
        signOut: 'Cerrar sesión',
        switchLanguage: 'English',
      },
      offline: {
        rail: 'Sin conexión — los cambios se sincronizarán',
        bar: 'Sin conexión — se sincronizará',
      },
      login: {
        caption: 'Inspección previa a la entrega',
        prompt: 'Inicia sesión con tu cuenta de Google de rvsofamerica.com para continuar.',
        signIn: 'Iniciar sesión con Google',
      },
      status: {
        not_started: 'Sin iniciar',
        in_progress: 'En curso',
        paused: 'En pausa',
        completed: 'Completado',
        unable_to_complete: 'No se pudo completar',
      },
      transition: {
        in_progress: 'Iniciar PDI',
        paused: 'Pausar',
        completed: 'Marcar completado',
        unable_to_complete: 'No se puede completar',
        reopen: 'Reabrir PDI',
      },
      dashboard: {
        title: 'Panel',
        allInspections: 'Todas las inspecciones',
        yourAssigned: 'Tus inspecciones asignadas',
        search: 'Buscar por número de RO…',
        searchAria: 'Buscar por número de RO',
        stats: { total: 'en total', inProgress: 'en curso', paused: 'en pausa', completed: 'completados', fails: 'fallas' },
        filters: { all: 'Todos', unable: 'No completado', button: 'Filtros', status: 'Estado', manufacturer: 'Fabricante' },
        groups: { inTheBay: 'En el taller', waiting: 'Por iniciar', finished: 'Terminados' },
        evaluated: '{{evaluated}} / {{total}} evaluados',
        passRate: '{{rate}}% aprobado',
        failCount: '{{count}} fallas',
        loadError: 'No se pudieron cargar los PDIs. Revisa tu conexión.',
        emptyCreate: 'Aún no hay PDIs. Crea uno para comenzar.',
        emptyAssigned: 'Aún no tienes PDIs asignados.',
        emptyFiltered: 'Ningún PDI coincide con los filtros.',
      },
      detail: {
        noticeNotStarted: 'Este PDI aún no se ha iniciado. Presiona Cambiar estado → Iniciar PDI para comenzar.',
        noticePaused: 'El PDI está en pausa. Reanúdalo para seguir registrando tiempo y hacer cambios.',
        noticeCompleted: 'Este PDI está completado. Los ítems son de solo lectura.',
        noticeUnable: 'Este PDI está marcado como no completable. Los ítems son de solo lectura.',
        itemsEvaluated: '{{evaluated}} de {{total}} ítems evaluados',
        passCount: '{{count}} pasan',
        failCount: '{{count}} fallas',
        changeStatus: 'Cambiar estado',
        deletePdi: 'Eliminar PDI',
        checklist: 'Lista',
        remaining: 'Faltan {{count}}',
        jumpTitle: 'Ir a una sección',
        remainingCount: '{{count}} pendientes',
        allEvaluated: 'Todos los ítems han sido evaluados.',
        showAll: 'Mostrar todos',
        deleteTitle: '¿Eliminar este PDI?',
        deleteBody: 'El RO {{ro}} y sus {{count}} ítems de inspección, fotos y reportes se eliminarán permanentemente.',
        deleteAnalytics: 'Su aporte a las estadísticas también se revertirá.',
        deleteFinal: 'Esto no se puede deshacer.',
        deleting: 'Eliminando…',
        errorDelete: 'No se pudo eliminar. Inténtalo de nuevo.',
        errorTransition: 'No se pudo actualizar el estado. Inténtalo de nuevo.',
        notFound: 'PDI no encontrado.',
        back: 'Volver al panel',
        show: 'Mostrar',
        order: 'Orden',
        filterAll: 'Todos los ítems',
        filterPassed: 'Pasan',
        filterFailed: 'Fallas',
        filterNa: 'N/A',
        filterIncomplete: 'Pendientes',
        filterCompleted: 'Evaluados',
        sortChecklist: 'Orden de la lista',
        sortFails: 'Fallas primero',
        sortIncomplete: 'Pendientes primero',
        noMatch: 'Ningún ítem coincide con este filtro.',
        editTechnicians: 'Editar técnicos',
        techsDialogTitle: 'Técnicos asignados',
        techsPrimaryHint: 'Toca para agregar o quitar. El primer técnico seleccionado es el principal.',
        techsPrimary: 'Principal',
        techsAtLeastOne: 'Asigna al menos un técnico.',
        errorTechs: 'No se pudieron actualizar los técnicos. Inténtalo de nuevo.',
      },
      item: {
        pass: 'Pasa',
        fail: 'Falla',
        na: 'N/A',
        naActive: '✓ No aplica',
        addNote: 'Agregar nota',
        note: 'Nota',
        notePlaceholder: 'Nota',
        saveNote: 'Guardar nota',
        saveError: 'No se pudo guardar. Inténtalo de nuevo.',
      },
      failDialog: {
        title: 'Marcar como falla',
        whatFailed: '¿Qué falló?',
        photos: 'Fotos',
        needPhoto: 'Agrega al menos una foto',
        confirm: 'Marcar como falla',
      },
      accessories: {
        title: 'Accesorios',
        present: 'Presente',
        notPresent: 'No presente',
        na: 'N/A',
        none: 'No hay accesorios definidos para este fabricante.',
      },
      reports: {
        title: 'Reportes',
        customer: 'Reporte del cliente',
        internal: 'Reporte interno',
        regenerate: 'Regenerar',
        regenerating: 'Regenerando…',
        generate: 'Generar reportes',
        generating: 'Generando…',
        description: 'Genera los reportes PDF para el cliente y para uso interno de esta inspección.',
        notYet: 'Aún no se han generado reportes para este PDI.',
        error: 'No se pudieron generar los reportes. Inténtalo de nuevo.',
      },
      suggest: {
        title: 'Sugerir nuevo ítem',
        intro: 'Sugiere un nuevo ítem de inspección para la plantilla de {{mfr}}. Un administrador lo revisará.',
        category: 'Categoría',
        subcategory: 'Subcategoría',
        none: 'Ninguna',
        item: 'Ítem de inspección',
        itemPlaceholder: 'Describe qué se debe inspeccionar…',
        submit: 'Enviar sugerencia',
        submitting: 'Enviando…',
        success: '¡Sugerencia enviada! Un administrador la revisará.',
        close: 'Cerrar',
        error: 'No se pudo enviar la sugerencia. Inténtalo de nuevo.',
      },
      common: {
        cancel: 'Cancelar',
        save: 'Guardar',
        saving: 'Guardando…',
        clear: 'Limpiar',
      },
    },
  },
};

function initialLanguage() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === 'en' || stored === 'es') return stored;
  return (navigator.language || '').toLowerCase().startsWith('es') ? 'es' : 'en';
}

const startLang = initialLanguage();

i18n.use(initReactI18next).init({
  resources,
  lng: startLang,
  fallbackLng: 'en',
  interpolation: { escapeValue: false }, // React escapes already
});

dayjs.locale(startLang === 'es' ? 'es' : 'en');

export function toggleLanguage() {
  const next = i18n.language === 'es' ? 'en' : 'es';
  i18n.changeLanguage(next);
  localStorage.setItem(STORAGE_KEY, next);
  dayjs.locale(next === 'es' ? 'es' : 'en');
}

export default i18n;
