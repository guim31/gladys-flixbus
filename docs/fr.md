# FlixBus

Les prochains cars FlixBus de vos gares routières dans Gladys : heure de départ, compte à rebours,
cars dans l'heure et places restantes, avec un widget de tableau de bord, des déclencheurs et une
action de scène. Tout vient de l'API publique du site FlixBus : ni compte, ni clé.

> **API non officielle.** Cette intégration lit la même API publique que le site de FlixBus. Elle
> n'est ni documentée ni prise en charge par FlixBus et peut changer sans prévenir. Cette intégration
> n'est pas affiliée à FlixBus ni à Flix SE.

> **Horaires prévus, pas de temps réel.** Sans clé, FlixBus publie les horaires et les places
> restantes, mais **ni les retards ni les suppressions** : l'intégration affiche les heures prévues.
> Un car supprimé disparaît simplement des horaires.

## Ce que vous obtenez

- Un appareil par gare routière suivie, avec une à cinq villes de destination : minutes avant le
  prochain car et avant le suivant, le prochain car et sa gare d'arrivée, les cars qui partent dans
  l'heure et les places restantes du prochain.
- Un widget de tableau de bord qui liste les prochains cars, colorés selon les places restantes.
- Deux déclencheurs de scène : « Il est temps de partir » (un car part dans 5 à 60 minutes) et « Car
  complet ».
- Une action de scène qui donne les prochains cars en nombres et en phrase pour un message ou une
  enceinte.

## Prérequis

- Gladys Assistant 5.3.0 ou plus récent.
- Un accès à Internet depuis Gladys (l'API est `global.api.flixbus.com`).

## Installation

Dans Gladys, ouvrez **Intégrations → Installer depuis GitHub** et collez l'adresse du dépôt :
`https://github.com/guim31/gladys-flixbus`.

## Configuration

### Réglages

- **Langue des textes** : langue des noms de fonctionnalités (fixés à la création d'un appareil) et
  des textes envoyés à vos scènes. Français par défaut.
- **Intervalle de rafraîchissement** : fréquence de lecture de FlixBus, 10 minutes par défaut (5, 10,
  15 ou 30). Les comptes à rebours avancent chaque minute entre deux lectures, sans aucune requête.

### Suivre une gare

FlixBus ne liste que les cars d'un trajet (d'une ville à une autre), pas le tableau complet d'une
gare : chaque gare est suivie **vers une ou plusieurs villes de destination**.

1. Lancez **Chercher une gare** avec un nom de ville (`Toulouse`) : elle liste ses gares routières.
2. Lancez **Suivre une gare** avec le nom complet de la gare (`Paris (Bercy Seine)`) et une ville de
   destination (`Lyon`). Une ville qui n'a qu'une gare peut se taper par son nom de ville.
3. Relancez **Suivre une gare** avec la même gare et une autre ville pour ajouter une destination
   (cinq au plus). L'appareil reste le même.
4. Créez l'appareil dans l'onglet **Découverte** de l'intégration.

### Retirer, consulter l'état

- **Ne plus suivre une gare** avec une destination retire cette destination ; sans destination, elle
  retire toute la gare. Son appareil reste dans Gladys jusqu'à ce que vous le supprimiez.
- **État** liste les gares suivies, leurs destinations et la dernière lecture de FlixBus.

## Appareils

Chaque gare suivie donne un appareil nommé `FlixBus · <gare>` :

| Fonctionnalité                   | Valeur                                               |
| -------------------------------- | ---------------------------------------------------- |
| Prochain car                     | minutes d'attente (1440 quand aucun car n'est prévu) |
| Car suivant                      | minutes avant le car d'après                         |
| Prochain car et destination      | `18:15 → Lyon (Gerland)`, à l'heure de la gare       |
| Cars dans l'heure                | nombre de cars qui partent dans les 60 minutes       |
| Places restantes du prochain car | places que FlixBus vend encore, 0 si complet         |

Tous les cars des destinations choisies comptent, correspondances comprises. Un car qui dessert deux
de vos destinations compte une fois.

## Widgets de tableau de bord

**Prochains FlixBus** : les prochains cars d'une gare, une ligne par car avec son heure, sa gare
d'arrivée, le compte à rebours, les places restantes et les correspondances. Vert s'il reste des
places, orange sous 5 places, rouge si complet. Le nombre de lignes, la légende et les cars complets
se règlent dans les réglages du widget.

## Déclencheurs de scène

- **Il est temps de partir** : un car part d'une gare suivie dans le nombre de minutes choisi (5 à
  60), une fois par car et par seuil.
- **Car complet** : un car qui avait encore des places devient complet, une fois par car.

Les deux donnent en variables la gare, la destination, la gare d'arrivée, l'heure de départ, les
minutes d'attente, les places restantes et les correspondances. Rien ne se déclenche à la première
lecture après un démarrage.

## Actions de scène

**Obtenir les prochains cars** donne, pour une gare suivie : une phrase (« Prochain FlixBus au départ
de Paris (Bercy Seine) : 18:15 pour Lyon (Gerland), dans 12 min, 40 places restantes, puis 21:15 pour
Lyon (Gerland). »), la destination, la gare d'arrivée et l'heure du prochain car, les minutes avant
lui et avant le suivant, ses places restantes, `sold_out` (1 ou 0) et les cars dans l'heure.

## Exemples de scènes

- À 7 h 45 en semaine, **Obtenir les prochains cars**, puis envoyer la phrase sur votre téléphone.
- **Il est temps de partir** à 30 minutes : l'annoncer sur une enceinte et allumer l'entrée.
- **Car complet** sur la gare d'où vous partez : un message pour acheter un autre billet à temps.

## Données, rafraîchissement et quotas

- Une recherche de trajets par destination à chaque rafraîchissement (une seconde pour le lendemain
  quand il reste moins de trois cars aujourd'hui), partagée par les gares d'une même ville. Avec
  l'intervalle par défaut et deux destinations : environ 12 requêtes par heure.
- FlixBus ne publie aucun quota pour cette API : elle est lue avec parcimonie. L'intervalle ne descend
  pas sous 5 minutes.
- Stocké dans `/data` : les gares suivies et leurs destinations seulement. Aucune donnée personnelle,
  aucun compte.

## Dépannage

- **« Plusieurs gares correspondent »** : tapez le nom complet de la gare tel que le liste **Chercher
  une gare**.
- **« Aucun car prévu »** : aucun car vers vos destinations depuis cette gare aujourd'hui et demain,
  ou le trajet n'existe pas depuis cette gare.
- **« FlixBus ne peut pas être lu »** : l'API est injoignable ou répond en erreur. Les comptes à
  rebours continuent depuis les derniers horaires, et l'intégration réessaie à chaque
  rafraîchissement.

## Limites

- Ni retards ni suppressions : FlixBus ne les publie qu'avec une clé d'API.
- FlixBus seulement : BlaBlaCar Bus n'a pas d'API publique propre.
- Développée sans accès à une API officielle ni compte FlixBus : vos retours sont les bienvenus.

**Par rapport à l'intégration Transitous (départs)** : Transitous lit les horaires ouverts (GTFS) de
nombreux opérateurs, dont FlixBus et BlaBlaCar Bus, et affiche tout le tableau d'un arrêt avec le
temps réel quand l'opérateur le fournit. Cette intégration-ci ne fait que FlixBus, par trajet, et
ajoute ce que Transitous n'a pas : les places restantes, les cars complets et leur déclencheur.

## Crédits

Données © FlixBus (Flix SE), lues depuis l'API publique de son site. Cette intégration n'est pas
affiliée à FlixBus.
