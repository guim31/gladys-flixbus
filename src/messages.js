// -----------------------------------------------------------------------------
// Texts sent from the container (feature names, action messages, widget
// contents, scene outputs), in the four languages of the Gladys interface.
// Entries are strings or functions of one parameter object. German says "du",
// Spanish "usted". Brand and place names never translate.
// -----------------------------------------------------------------------------

export const INIT_FAILED = {
  en: 'Initialisation failed, check the integration logs.',
  fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
  de: 'Initialisierung fehlgeschlagen, sieh dir die Protokolle der Integration an.',
  es: 'La inicialización ha fallado, consulte los registros de la integración.',
};

// Feature names (frozen when the device is created, in the configured language).
export const NAMES = {
  en: {
    next: 'Next bus',
    following: 'Following bus',
    departure: 'Next bus and destination',
    hour: 'Buses within the hour',
    seats: 'Seats left on the next bus',
  },
  fr: {
    next: 'Prochain car',
    following: 'Car suivant',
    departure: 'Prochain car et destination',
    hour: "Cars dans l'heure",
    seats: 'Places restantes du prochain car',
  },
  de: {
    next: 'Nächster Bus',
    following: 'Übernächster Bus',
    departure: 'Nächster Bus und Ziel',
    hour: 'Busse in der nächsten Stunde',
    seats: 'Freie Plätze im nächsten Bus',
  },
  es: {
    next: 'Próximo autobús',
    following: 'Autobús siguiente',
    departure: 'Próximo autobús y destino',
    hour: 'Autobuses en la próxima hora',
    seats: 'Plazas libres del próximo autobús',
  },
};

export const TEXT = {
  en: {
    sameCity: ({ destination }) =>
      `The station is in ${destination}: choose another destination city.`,
    statusWatchFailed: 'last read failed',
    noDeparture: 'No bus scheduled',
    wait: ({ minutes }) => `${minutes} min`,
    seats: ({ seats }) => `${seats} seats`,
    full: 'sold out',
    direct: 'direct',
    transfers: ({ count }) => `${count} change(s)`,
    gone: 'This station is no longer watched: pick it again.',
    unavailable: 'FlixBus has not been read yet: try again in a minute.',
    pickStation: 'Pick a watched station in the settings of this widget.',
    loading: 'Reading FlixBus…',
    legend: 'Wait · seats left · changes',
    serviceDown: ({ error }) => `FlixBus cannot be read (${error}).`,
    searchNeedText: 'Type the name of a city or of a bus station.',
    searchFound: ({ count }) => `${count} bus station(s) found:`,
    searchNone: ({ query }) => `No FlixBus station matches "${query}".`,
    searchHint: 'Add one with "Watch a station", by its full name and a destination.',
    needDestination: 'Type the destination city: FlixBus lists the buses of a route only.',
    addAmbiguous: 'Several stations match: type the full name of the one you want.',
    cityUnknown: ({ query }) => `No FlixBus city matches "${query}".`,
    cityAmbiguous: 'Several cities match: type the exact name of the one you want.',
    alreadyWatched: ({ name, destination }) => `${name} → ${destination} is already watched.`,
    tooMany: ({ max }) => `${max} stations at most: remove one first.`,
    tooManyDestinations: ({ max }) => `${max} destinations per station at most.`,
    added: ({ name, destination }) =>
      `${name} → ${destination} added. Create its device in the Discover tab of the integration.`,
    destinationAdded: ({ name, destination }) =>
      `${destination} added to the destinations of ${name}.`,
    removeUnknown: ({ query }) => `No watched station is named "${query}".`,
    removeAmbiguous: 'Several watched stations match: type the full name shown in the status.',
    removeNoDestination: ({ name, destination }) =>
      `${name} has no destination named "${destination}".`,
    removed: ({ name }) => `${name} is no longer watched. Delete its device in Gladys if needed.`,
    destinationRemoved: ({ name, destination }) =>
      `${destination} removed from the destinations of ${name}.`,
    statusNone: 'No station watched yet: use "Watch a station".',
    statusStations: ({ count }) => `${count} station(s) watched:`,
    statusCreated: 'device created',
    statusNotCreated: 'device not created yet (Discover tab)',
    statusRefreshed: ({ age }) => `Last read of FlixBus: ${age} s ago.`,
    statusNeverRefreshed: 'FlixBus is read once a device is created.',
    statusError: ({ error }) => `Last error: ${error}`,
    sentence: ({ time, destination, station, when, seats }) =>
      `Next FlixBus from ${station}: ${time} to ${destination}, ${when}${seats}`,
    in: ({ minutes }) => `in ${minutes} min`,
    now: 'now',
    seatsLeft: ({ seats }) => `, ${seats} seats left`,
    soldOut: ', sold out',
    then: ({ time, destination }) => `, then ${time} to ${destination}`,
    nothingAt: ({ station }) => `No FlixBus scheduled from ${station}.`,
  },
  fr: {
    sameCity: ({ destination }) =>
      `La gare est à ${destination} : choisissez une autre ville de destination.`,
    statusWatchFailed: 'dernière lecture en échec',
    noDeparture: 'Aucun car prévu',
    wait: ({ minutes }) => `${minutes} min`,
    seats: ({ seats }) => `${seats} places`,
    full: 'complet',
    direct: 'direct',
    transfers: ({ count }) => `${count} corresp.`,
    gone: "Cette gare n'est plus suivie : choisissez-la de nouveau.",
    unavailable: "FlixBus n'a pas encore été lu : réessayez dans une minute.",
    pickStation: 'Choisissez une gare suivie dans les réglages de ce widget.',
    loading: 'Lecture de FlixBus…',
    legend: 'Attente · places restantes · correspondances',
    serviceDown: ({ error }) => `FlixBus ne peut pas être lu (${error}).`,
    searchNeedText: "Tapez le nom d'une ville ou d'une gare routière.",
    searchFound: ({ count }) => `${count} gare(s) routière(s) trouvée(s) :`,
    searchNone: ({ query }) => `Aucune gare FlixBus ne correspond à « ${query} ».`,
    searchHint: 'Ajoutez-en une avec « Suivre une gare », par son nom complet et une destination.',
    needDestination:
      "Tapez la ville de destination : FlixBus ne liste que les cars d'un trajet donné.",
    addAmbiguous: 'Plusieurs gares correspondent : tapez le nom complet de celle que vous voulez.',
    cityUnknown: ({ query }) => `Aucune ville FlixBus ne correspond à « ${query} ».`,
    cityAmbiguous: 'Plusieurs villes correspondent : tapez le nom exact de celle que vous voulez.',
    alreadyWatched: ({ name, destination }) => `${name} → ${destination} est déjà suivi.`,
    tooMany: ({ max }) => `${max} gares au plus : retirez-en une d'abord.`,
    tooManyDestinations: ({ max }) => `${max} destinations par gare au plus.`,
    added: ({ name, destination }) =>
      `${name} → ${destination} ajouté. Créez son appareil dans l'onglet Découverte de l'intégration.`,
    destinationAdded: ({ name, destination }) =>
      `${destination} ajoutée aux destinations de ${name}.`,
    removeUnknown: ({ query }) => `Aucune gare suivie ne s'appelle « ${query} ».`,
    removeAmbiguous:
      "Plusieurs gares suivies correspondent : tapez le nom complet affiché dans l'état.",
    removeNoDestination: ({ name, destination }) =>
      `${name} n'a pas de destination « ${destination} ».`,
    removed: ({ name }) =>
      `${name} n'est plus suivie. Supprimez son appareil dans Gladys si besoin.`,
    destinationRemoved: ({ name, destination }) =>
      `${destination} retirée des destinations de ${name}.`,
    statusNone: 'Aucune gare suivie pour le moment : utilisez « Suivre une gare ».',
    statusStations: ({ count }) => `${count} gare(s) suivie(s) :`,
    statusCreated: 'appareil créé',
    statusNotCreated: 'appareil pas encore créé (onglet Découverte)',
    statusRefreshed: ({ age }) => `Dernière lecture de FlixBus : il y a ${age} s.`,
    statusNeverRefreshed: 'FlixBus est lu dès qu’un appareil est créé.',
    statusError: ({ error }) => `Dernière erreur : ${error}`,
    sentence: ({ time, destination, station, when, seats }) =>
      `Prochain FlixBus au départ de ${station} : ${time} pour ${destination}, ${when}${seats}`,
    in: ({ minutes }) => `dans ${minutes} min`,
    now: 'maintenant',
    seatsLeft: ({ seats }) => `, ${seats} places restantes`,
    soldOut: ', complet',
    then: ({ time, destination }) => `, puis ${time} pour ${destination}`,
    nothingAt: ({ station }) => `Aucun FlixBus prévu au départ de ${station}.`,
  },
  de: {
    sameCity: ({ destination }) =>
      `Der Bahnhof liegt in ${destination}: wähle eine andere Zielstadt.`,
    statusWatchFailed: 'letzte Abfrage fehlgeschlagen',
    noDeparture: 'Kein Bus geplant',
    wait: ({ minutes }) => `${minutes} Min.`,
    seats: ({ seats }) => `${seats} Plätze`,
    full: 'ausgebucht',
    direct: 'direkt',
    transfers: ({ count }) => `${count} Umst.`,
    gone: 'Dieser Bahnhof wird nicht mehr verfolgt: wähle ihn erneut.',
    unavailable: 'FlixBus wurde noch nicht gelesen: versuche es in einer Minute erneut.',
    pickStation: 'Wähle einen verfolgten Bahnhof in den Einstellungen dieses Widgets.',
    loading: 'FlixBus wird gelesen…',
    legend: 'Wartezeit · freie Plätze · Umstiege',
    serviceDown: ({ error }) => `FlixBus kann nicht gelesen werden (${error}).`,
    searchNeedText: 'Gib den Namen einer Stadt oder eines Busbahnhofs ein.',
    searchFound: ({ count }) => `${count} Busbahnhof/Busbahnhöfe gefunden:`,
    searchNone: ({ query }) => `Kein FlixBus-Halt passt zu „${query}“.`,
    searchHint: 'Füge einen mit „Bahnhof verfolgen“ hinzu, per vollständigem Namen und Ziel.',
    needDestination: 'Gib die Zielstadt ein: FlixBus listet nur die Busse einer Strecke.',
    addAmbiguous: 'Mehrere Halte passen: gib den vollständigen Namen des gewünschten ein.',
    cityUnknown: ({ query }) => `Keine FlixBus-Stadt passt zu „${query}“.`,
    cityAmbiguous: 'Mehrere Städte passen: gib den genauen Namen der gewünschten ein.',
    alreadyWatched: ({ name, destination }) => `${name} → ${destination} wird bereits verfolgt.`,
    tooMany: ({ max }) => `Höchstens ${max} Bahnhöfe: entferne zuerst einen.`,
    tooManyDestinations: ({ max }) => `Höchstens ${max} Ziele pro Bahnhof.`,
    added: ({ name, destination }) =>
      `${name} → ${destination} hinzugefügt. Lege sein Gerät im Tab „Entdecken“ der Integration an.`,
    destinationAdded: ({ name, destination }) =>
      `${destination} zu den Zielen von ${name} hinzugefügt.`,
    removeUnknown: ({ query }) => `Kein verfolgter Bahnhof heißt „${query}“.`,
    removeAmbiguous:
      'Mehrere verfolgte Bahnhöfe passen: gib den vollständigen Namen aus dem Status ein.',
    removeNoDestination: ({ name, destination }) =>
      `${name} hat kein Ziel namens „${destination}“.`,
    removed: ({ name }) =>
      `${name} wird nicht mehr verfolgt. Lösche sein Gerät in Gladys, falls nötig.`,
    destinationRemoved: ({ name, destination }) =>
      `${destination} aus den Zielen von ${name} entfernt.`,
    statusNone: 'Noch kein Bahnhof verfolgt: nutze „Bahnhof verfolgen“.',
    statusStations: ({ count }) => `${count} Bahnhof/Bahnhöfe verfolgt:`,
    statusCreated: 'Gerät angelegt',
    statusNotCreated: 'Gerät noch nicht angelegt (Tab „Entdecken“)',
    statusRefreshed: ({ age }) => `Letzte Abfrage von FlixBus: vor ${age} s.`,
    statusNeverRefreshed: 'FlixBus wird gelesen, sobald ein Gerät angelegt ist.',
    statusError: ({ error }) => `Letzter Fehler: ${error}`,
    sentence: ({ time, destination, station, when, seats }) =>
      `Nächster FlixBus ab ${station}: ${time} nach ${destination}, ${when}${seats}`,
    in: ({ minutes }) => `in ${minutes} Min.`,
    now: 'jetzt',
    seatsLeft: ({ seats }) => `, ${seats} freie Plätze`,
    soldOut: ', ausgebucht',
    then: ({ time, destination }) => `, danach ${time} nach ${destination}`,
    nothingAt: ({ station }) => `Kein FlixBus ab ${station} geplant.`,
  },
  es: {
    sameCity: ({ destination }) =>
      `La estación está en ${destination}: elija otra ciudad de destino.`,
    statusWatchFailed: 'última lectura fallida',
    noDeparture: 'Ningún autobús previsto',
    wait: ({ minutes }) => `${minutes} min`,
    seats: ({ seats }) => `${seats} plazas`,
    full: 'completo',
    direct: 'directo',
    transfers: ({ count }) => `${count} transb.`,
    gone: 'Esta estación ya no se sigue: elíjala de nuevo.',
    unavailable: 'FlixBus aún no se ha leído: inténtelo de nuevo en un minuto.',
    pickStation: 'Elija una estación seguida en los ajustes de este widget.',
    loading: 'Leyendo FlixBus…',
    legend: 'Espera · plazas libres · transbordos',
    serviceDown: ({ error }) => `No se puede leer FlixBus (${error}).`,
    searchNeedText: 'Escriba el nombre de una ciudad o de una estación de autobuses.',
    searchFound: ({ count }) => `${count} estación(es) de autobuses encontrada(s):`,
    searchNone: ({ query }) => `Ninguna estación FlixBus coincide con «${query}».`,
    searchHint: 'Añada una con «Seguir una estación», por su nombre completo y un destino.',
    needDestination:
      'Escriba la ciudad de destino: FlixBus solo muestra los autobuses de un trayecto.',
    addAmbiguous: 'Varias estaciones coinciden: escriba el nombre completo de la que desea.',
    cityUnknown: ({ query }) => `Ninguna ciudad FlixBus coincide con «${query}».`,
    cityAmbiguous: 'Varias ciudades coinciden: escriba el nombre exacto de la que desea.',
    alreadyWatched: ({ name, destination }) => `${name} → ${destination} ya se sigue.`,
    tooMany: ({ max }) => `${max} estaciones como máximo: elimine una primero.`,
    tooManyDestinations: ({ max }) => `${max} destinos por estación como máximo.`,
    added: ({ name, destination }) =>
      `${name} → ${destination} añadido. Cree su dispositivo en la pestaña Descubrir de la integración.`,
    destinationAdded: ({ name, destination }) =>
      `${destination} añadido a los destinos de ${name}.`,
    removeUnknown: ({ query }) => `Ninguna estación seguida se llama «${query}».`,
    removeAmbiguous:
      'Varias estaciones seguidas coinciden: escriba el nombre completo mostrado en el estado.',
    removeNoDestination: ({ name, destination }) =>
      `${name} no tiene ningún destino «${destination}».`,
    removed: ({ name }) =>
      `${name} ya no se sigue. Elimine su dispositivo en Gladys si es necesario.`,
    destinationRemoved: ({ name, destination }) =>
      `${destination} eliminado de los destinos de ${name}.`,
    statusNone: 'Aún no se sigue ninguna estación: use «Seguir una estación».',
    statusStations: ({ count }) => `${count} estación(es) seguida(s):`,
    statusCreated: 'dispositivo creado',
    statusNotCreated: 'dispositivo aún no creado (pestaña Descubrir)',
    statusRefreshed: ({ age }) => `Última lectura de FlixBus: hace ${age} s.`,
    statusNeverRefreshed: 'FlixBus se lee en cuanto se crea un dispositivo.',
    statusError: ({ error }) => `Último error: ${error}`,
    sentence: ({ time, destination, station, when, seats }) =>
      `Próximo FlixBus desde ${station}: ${time} hacia ${destination}, ${when}${seats}`,
    in: ({ minutes }) => `en ${minutes} min`,
    now: 'ahora',
    seatsLeft: ({ seats }) => `, ${seats} plazas libres`,
    soldOut: ', completo',
    then: ({ time, destination }) => `, luego ${time} hacia ${destination}`,
    nothingAt: ({ station }) => `Ningún FlixBus previsto desde ${station}.`,
  },
};

/** One text of a table, in a language (English when unknown). */
export function say(table, language, key, params = {}) {
  const entry = (table[language] ?? table.en)[key] ?? table.en[key];
  return typeof entry === 'function' ? entry(params) : entry;
}

/** One text in every language of the table. */
export function sayAll(table, key, params = {}) {
  return Object.fromEntries(
    Object.keys(table).map((language) => [language, say(table, language, key, params)]),
  );
}

/**
 * A failed action: Gladys shows it in red, in the user's language. The
 * message is the multi-language object; `Error.message` stays English for the logs.
 */
export class ActionFailure extends Error {
  constructor(text) {
    super(text.en);
    this.message = text;
  }
}
