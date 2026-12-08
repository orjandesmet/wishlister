import type { WhatsNewEntry } from "./lib/whatsNew.ts";

/**
 * What's new, newest first, shown once per account after an update (#194).
 *
 * Add an entry in the PR that builds a user-facing change (not for fixes or
 * behind-the-scenes work), in English and Dutch, at the top:
 * - `id`: a short name that never changes, e.g. "table-view".
 * - `version`: "next". The release tag doesn't exist yet; when it's pushed, the
 *   "What's new versions" workflow replaces every "next" with it on main. A build
 *   of the tag itself already counts "next" as that tag.
 * - `display`: how it pops up after the update. "card" for a bigger change;
 *   "tooltip" with a `target` (the `data-whats-new` value of the element it's about)
 *   for a small one; "list" to only show it in the full list in Settings. More
 *   than a couple of unseen tooltips share the card instead.
 *
 * Preview it on dev or a deploy preview with `?whatsNew` (everything after v1.1.2)
 * or `?whatsNew=<id>`.
 */
export const whatsNew: WhatsNewEntry[] = [
  {
    id: "suggestions",
    version: "v1.2.0",
    display: "tooltip",
    target: "add-suggestion-button",
    title: { en: "Suggest items for others", nl: "Iets voorstellen voor anderen" },
    text: {
      en: "On someone else's list you can now suggest an item. They never see it; the others see it as suggested by someone else, and questions about it come to you.",
      nl: "Op het lijstje van iemand anders kun je nu iets voorstellen. Zij zien het nooit; de anderen zien dat iemand anders het voorstelde, en vragen erover komen bij jou terecht.",
    },
  },
  {
    id: "whats-new",
    version: "v1.2.0",
    title: { en: "What's new", nl: "Wat is er nieuw" },
    text: {
      en: "After an update, the app now shows what changed. You can read every change again in Settings.",
      nl: "Na een update toont de app nu wat er veranderd is. Je kunt alle veranderingen teruglezen bij Instellingen.",
    },
    display: "list",
  },
  // Earlier releases, from their release notes. Everyone counts as having seen up to
  // v1.1.2, so these only show in the full list.
  {
    id: "compact-buy-button",
    version: "v1.1.2",
    display: "list",
    title: { en: "Tidier compact cards", nl: "Nettere compacte kaarten" },
    text: {
      en: "On compact cards, the buy button and Details now stay neatly in place, also on items without a price or link.",
      nl: "Op compacte kaarten staan de koopknop en Details nu netjes op hun plaats, ook bij items zonder prijs of link.",
    },
  },
  {
    id: "my-purchases",
    version: "v1.1.0",
    display: "list",
    title: { en: "What I bought", nl: "Wat ik kocht" },
    text: {
      en: "Settings now lists everything you bought for upcoming occasions. Tick what has been delivered: only you see it, and you can show the tick on the lists too.",
      nl: "Bij Instellingen zie je nu alles wat je kocht voor komende gelegenheden. Vink aan wat geleverd is: alleen jij ziet dat, en je kunt het vinkje ook op de lijsten tonen.",
    },
  },
  {
    id: "table-view",
    version: "v1.0.0",
    display: "list",
    title: { en: "Table view", nl: "Tabelweergave" },
    text: {
      en: "On a wide screen you can now see a wish list as a table.",
      nl: "Op een breed scherm kun je een verlanglijst nu als tabel bekijken.",
    },
  },
  {
    id: "app-version",
    version: "v1.0.0",
    display: "list",
    title: { en: "App version in Settings", nl: "App-versie bij Instellingen" },
    text: {
      en: "The bottom of the Settings page shows which version of the app you're using.",
      nl: "Onderaan Instellingen zie je welke versie van de app je gebruikt.",
    },
  },
  {
    id: "secret-santa-nudge",
    version: "v0.8.0",
    display: "list",
    title: { en: "Nudge your Secret Santa", nl: "Por je Secret Santa" },
    text: {
      en: "Drawn for Secret Santa and your list is nearly empty? Your giver can anonymously ask you to add more wishes.",
      nl: "Getrokken voor Secret Santa en is je lijst bijna leeg? Wie jou trok kan je anoniem vragen om meer wensen toe te voegen.",
    },
  },
  {
    id: "occasion-cleanup",
    version: "v0.8.0",
    display: "list",
    title: { en: "Clean up after an occasion", nl: "Opruimen na een gelegenheid" },
    text: {
      en: "After an occasion, the app offers to remove the items that were bought for it. Uncheck an item to keep it on your list.",
      nl: "Na een gelegenheid stelt de app voor om de items die ervoor gekocht zijn te verwijderen. Vink een item uit om het op je lijst te houden.",
    },
  },
  {
    id: "secret-santa",
    version: "v0.7.0",
    display: "list",
    title: { en: "Secret Santa", nl: "Secret Santa" },
    text: {
      en: "Group managers can draw Secret Santa for an occasion. Everyone gets an email with the person they buy for.",
      nl: "Groepsbeheerders kunnen lootjes trekken voor een gelegenheid. Iedereen krijgt een e-mail met de persoon voor wie hij of zij koopt.",
    },
  },
  {
    id: "wanted-level",
    version: "v0.7.0",
    display: "list",
    title: { en: "How much do you want it?", nl: "Hoe graag wil je het?" },
    text: {
      en: 'Mark an item as "I really want this" or even more. Others see hearts, and lists can be sorted most wanted first.',
      nl: 'Duid een item aan als "Dit wil ik echt graag" of nog meer. Anderen zien hartjes, en lijsten kun je sorteren op meest gewenst.',
    },
  },
  {
    id: "compact-cards",
    version: "v0.7.0",
    display: "list",
    title: { en: "Compact cards and price sorting", nl: "Compacte kaarten en sorteren op prijs" },
    text: {
      en: "Choose compact item cards in Settings to see more at once, and sort a list by price.",
      nl: "Kies compacte kaarten bij Instellingen om meer tegelijk te zien, en sorteer een lijst op prijs.",
    },
  },
  {
    id: "group-collapse",
    version: "v0.7.0",
    display: "list",
    title: { en: "Fold group members away", nl: "Groepsleden inklappen" },
    text: {
      en: "On the groups page, members can be folded away so the page stays short.",
      nl: "Op de groepenpagina kun je de leden inklappen, zodat de pagina kort blijft.",
    },
  },
  {
    id: "item-pictures-upload",
    version: "v0.6.0",
    display: "list",
    title: { en: "Your own pictures", nl: "Je eigen foto's" },
    text: {
      en: "Add up to 5 pictures to an item, from your phone or as a link.",
      nl: "Voeg tot 5 foto's toe aan een item, van je telefoon of als link.",
    },
  },
  {
    id: "item-descriptions",
    version: "v0.6.0",
    display: "list",
    title: { en: "Descriptions", nl: "Beschrijvingen" },
    text: {
      en: "Items can have a description, with bold, lists and links.",
      nl: "Items kunnen een beschrijving hebben, met vet, lijstjes en links.",
    },
  },
  {
    id: "item-questions",
    version: "v0.6.0",
    display: "list",
    title: { en: "Ask anonymous questions", nl: "Stel anonieme vragen" },
    text: {
      en: "Not sure which size or colour? Ask about an item without the owner knowing who asked.",
      nl: "Twijfel je over maat of kleur? Stel een vraag over een item zonder dat de eigenaar weet wie het vroeg.",
    },
  },
  {
    id: "faster-lists",
    version: "v0.6.0",
    display: "list",
    title: { en: "Faster lists", nl: "Snellere lijsten" },
    text: {
      en: "Groups and lists are loaded ahead, so switching between them is instant.",
      nl: "Groepen en lijsten worden vooraf geladen, zodat wisselen meteen gaat.",
    },
  },
  {
    id: "seasonal-themes",
    version: "v0.5.0",
    display: "list",
    title: { en: "Seasonal themes", nl: "Seizoensthema's" },
    text: {
      en: "Around Sinterklaas, Christmas, New Year, Easter and Halloween the app dresses up. You can switch it off in Settings.",
      nl: "Rond Sinterklaas, Kerstmis, Nieuwjaar, Pasen en Halloween verkleedt de app zich. Je kunt het uitzetten bij Instellingen.",
    },
  },
  {
    id: "list-menu",
    version: "v0.5.0",
    display: "list",
    title: { en: "Jump to any list", nl: "Spring naar elke lijst" },
    text: {
      en: "The menu next to a list's name now shows everyone in your groups.",
      nl: "Het menu naast de naam van een lijst toont nu iedereen uit je groepen.",
    },
  },
  {
    id: "link-lookup",
    version: "v0.5.0",
    display: "list",
    title: { en: "Pictures and details from links", nl: "Foto's en gegevens uit links" },
    text: {
      en: "Paste a link in the item form and the app fills in the name, price and picture.",
      nl: "Plak een link in het itemformulier en de app vult naam, prijs en foto in.",
    },
  },
  {
    id: "removed-bought-items",
    version: "v0.5.0",
    display: "list",
    title: { en: "Removed after you bought it", nl: "Verwijderd nadat je het kocht" },
    text: {
      en: "If someone removes an item you already bought, you get an email and still see it as bought.",
      nl: "Als iemand een item verwijdert dat jij al kocht, krijg je een e-mail en zie je het nog als gekocht.",
    },
  },
  {
    id: "added-email",
    version: "v0.5.0",
    display: "list",
    title: {
      en: "Email when you're added to a group",
      nl: "E-mail als je aan een groep wordt toegevoegd",
    },
    text: {
      en: "You now get an email when someone adds you to a group.",
      nl: "Je krijgt nu een e-mail als iemand je aan een groep toevoegt.",
    },
  },
  {
    id: "redesign",
    version: "v0.4.0",
    display: "list",
    title: { en: "A new look", nl: "Een nieuwe look" },
    text: {
      en: "A fresh design and a new app icon, a Settings page, and better support for screen readers and keyboards.",
      nl: "Een fris ontwerp en een nieuw app-icoon, een pagina Instellingen, en betere ondersteuning voor schermlezers en toetsenborden.",
    },
  },
  {
    id: "not-wanted",
    version: "v0.4.0",
    display: "list",
    title: { en: "Please don't buy", nl: "Liever niet" },
    text: {
      en: "Add things you don't want to your list, so nobody buys them.",
      nl: "Zet dingen die je niet wilt op je lijst, zodat niemand ze koopt.",
    },
  },
  {
    id: "prices",
    version: "v0.4.0",
    display: "list",
    title: { en: "Prices in your currency", nl: "Prijzen in jouw munt" },
    text: {
      en: "Items show their price, converted to the currency you pick in Settings.",
      nl: "Items tonen hun prijs, omgerekend naar de munt die je kiest bij Instellingen.",
    },
  },
  {
    id: "next-occasion",
    version: "v0.4.0",
    display: "list",
    title: { en: "Next occasion", nl: "Volgende gelegenheid" },
    text: {
      en: "The groups overview shows each group's next occasion.",
      nl: "Het groepenoverzicht toont de volgende gelegenheid van elke groep.",
    },
  },
  {
    id: "longer-sign-in",
    version: "v0.4.0",
    display: "list",
    title: { en: "Stay signed in", nl: "Blijf aangemeld" },
    text: {
      en: "You stay signed in longer, and signing out only signs out this device.",
      nl: "Je blijft langer aangemeld, en afmelden meldt alleen dit toestel af.",
    },
  },
  {
    id: "follow-lists",
    version: "v0.3.0",
    display: "list",
    title: { en: "Follow wish lists", nl: "Verlanglijsten volgen" },
    text: {
      en: "Follow someone's list to get a daily email when items are added, removed or bought. Buying something follows the list for you.",
      nl: "Volg iemands lijst om een dagelijkse e-mail te krijgen als items toegevoegd, verwijderd of gekocht worden. Iets kopen volgt de lijst automatisch.",
    },
  },
  {
    id: "occasions",
    version: "v0.3.0",
    display: "list",
    title: { en: "Group occasions", nl: "Gelegenheden in groepen" },
    text: {
      en: "Groups can have occasions with a date, like a birthday or Christmas.",
      nl: "Groepen kunnen gelegenheden met een datum hebben, zoals een verjaardag of Kerstmis.",
    },
  },
  {
    id: "quick-add",
    version: "v0.3.0",
    display: "list",
    title: { en: "Quick add", nl: "Snel toevoegen" },
    text: {
      en: "Type item after item without opening the form, or paste a link to add it with its name.",
      nl: "Typ item na item zonder het formulier te openen, of plak een link om het met zijn naam toe te voegen.",
    },
  },
  {
    id: "sort-bulk-edit",
    version: "v0.3.0",
    display: "list",
    title: { en: "Sort, group and bulk edit", nl: "Sorteren, groeperen en samen bewerken" },
    text: {
      en: "Sort or group a list by category, and change or delete several items at once.",
      nl: "Sorteer of groepeer een lijst per categorie, en wijzig of verwijder meerdere items tegelijk.",
    },
  },
  {
    id: "dutch",
    version: "v0.3.0",
    display: "list",
    title: { en: "Nederlands", nl: "Nederlands" },
    text: {
      en: "The app speaks Dutch as well as English, and suggests categories as you type.",
      nl: "De app spreekt nu ook Nederlands, en stelt categorieën voor terwijl je typt.",
    },
  },
  {
    id: "invites",
    version: "v0.2.0",
    display: "list",
    title: { en: "Invite links and guardians", nl: "Uitnodigingslinks en voogden" },
    text: {
      en: "Invite people with a link or by email, and join a group only as a parent of your children.",
      nl: "Nodig mensen uit met een link of per e-mail, en word lid van een groep enkel als ouder van je kinderen.",
    },
  },
  {
    id: "first-version",
    version: "v0.1.0",
    display: "list",
    title: { en: "Wishlister is here", nl: "Wishlister is er" },
    text: {
      en: "Share your wish list with family and friends, in groups, and mark what you bought so nobody buys the same gift twice.",
      nl: "Deel je verlanglijst met familie en vrienden, in groepen, en duid aan wat je kocht zodat niemand hetzelfde cadeau twee keer koopt.",
    },
  },
];
