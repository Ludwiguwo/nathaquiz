import type { Category, Pack } from '../shared/types'
export { validatePack } from '../shared/validatePack'

const geografie: [string, string][] = [
  [
    'Wien, Bratislava, Budapest. Welche Hauptstadt erreichst du als Nächstes auf der Donau flussabwärts?',
    'Belgrad',
  ],
  ['Welches österreichische Bundesland grenzt sowohl an Italien als auch an Slowenien?', 'Kärnten'],
  ['Welcher Fluss trifft in Passau am Dreiflüsseeck auf Donau und Ilz?', 'Inn'],
  ['Welches Land hat eine gemeinsame Grenze mit Deutschland und eine mit der Ukraine?', 'Polen'],
  ['Wie heißt die russische Exklave an der Ostsee zwischen Polen und Litauen?', 'Kaliningrad'],
  ['In welches abflusslose Binnenmeer mündet die Wolga?', 'Kaspisches Meer'],
  ['Welcher Pass verbindet Stuben in Vorarlberg mit St. Anton in Tirol?', 'Arlbergpass'],
  ['In welchem Land entspringen sowohl der Rhein als auch die Rhône?', 'Schweiz'],
  ['Welcher englischsprachige Staat liegt an der Atlantikküste zwischen Venezuela und Suriname?', 'Guyana'],
  ['Auf welcher Insel liegen Haiti und die Dominikanische Republik?', 'Hispaniola'],
  ['Zwei Staaten teilen sich den Titicacasee. Einer ist Peru. Wie heißt der andere?', 'Bolivien'],
  [
    'Wie heißt die Hauptstadt des einzigen südamerikanischen Landes mit Portugiesisch als Amtssprache?',
    'Brasília',
  ],
  ['Welches Königreich ist vollständig von der Republik Südafrika umschlossen?', 'Lesotho'],
  ['Du fährst per Schiff vom Marmarameer in die Ägäis. Welche Meerenge durchquerst du?', 'Dardanellen'],
  ['Unter welchem Namen war Sri Lanka bis 1972 bekannt?', 'Ceylon'],
  ['Mit welchem Nachbarland hat Österreich die längste gemeinsame Grenze?', 'Deutschland'],
  [
    'Du reist durch die drei baltischen Hauptstädte von Tallinn nach Vilnius. Welche liegt dazwischen?',
    'Riga',
  ],
  ['Welches südamerikanische Land hat sowohl eine Karibik- als auch eine Pazifikküste?', 'Kolumbien'],
  ['In welchem Gebirge liegt der Aconcagua, der höchste Berg außerhalb Asiens?', 'Anden'],
  ['Welcher Fluss bildet die Grenze zwischen dem US-Bundesstaat Texas und Mexiko?', 'Rio Grande (Río Bravo)'],
  ['Wie heißt das kleinste Land auf dem afrikanischen Festland, dessen Hauptstadt Banjul ist?', 'Gambia'],
  ['In welcher Stadt treffen der Weiße und der Blaue Nil aufeinander?', 'Khartum'],
  ['Welche Insel teilen sich Indonesien, Malaysia und Brunei?', 'Borneo'],
  ['Welches Fürstentum liegt in den Pyrenäen und hat genau zwei Nachbarländer?', 'Andorra'],
  [
    'Auf welcher Inselgruppe Ecuadors beobachtete Charles Darwin die später nach ihm benannten Finken?',
    'Galápagosinseln',
  ],
  ['Welche beiden Staaten teilen sich die längste Staatsgrenze der Welt?', 'Kanada und die USA'],
  ['Welcher Fluss fließt unter dem Ponte Vecchio in Florenz hindurch und später durch Pisa?', 'Arno'],
  ['Zu welchem Staat gehören die Osterinsel und die Hafenstadt Valparaíso?', 'Chile'],
  ['Welche australische Großstadt am Swan River ist die Hauptstadt von Western Australia?', 'Perth'],
  ['Welche Meerenge trennt Feuerland vom südamerikanischen Festland?', 'Magellanstraße'],
]

const essen: [string, string][] = [
  ['Wie heißt das dick eingekochte Zwetschkenmus, mit dem man in Wien einen Germknödel füllt?', 'Powidl'],
  ['Welche Innerei ist neben dem Herzen die Hauptzutat im Wiener Beuschel?', 'Lunge'],
  [
    'In deiner Rindsuppe schwimmen feine Streifen aus Palatschinken. Wie heißen sie in Österreich?',
    'Frittaten',
  ],
  [
    'Für den Tafelspitz brauchst du Kren. Unter welchem Namen findest du diese Wurzel in Deutschland?',
    'Meerrettich',
  ],
  ['Aus der Milch welches Tiers wird französischer Roquefort hergestellt?', 'Schaf'],
  ['Wie heißt die Flüssigkeit, die beim Käsemachen nach dem Abtrennen des Bruchs übrig bleibt?', 'Molke'],
  ['Welchen Hauptbestandteil des Mehls wäschst du aus dem Weizenteig, um Seitan zu machen?', 'Stärke'],
  ['Wie heißt das Kochwasser von Kichererbsen, das sich wie Eiklar aufschlagen lässt?', 'Aquafaba'],
  ['Welche Teile des Kapernstrauchs legt man für kleine Kapern ein, bevor sie sich öffnen?', 'Blütenknospen'],
  ['Welches Gewürz besteht aus den getrockneten Narben einer Krokusblüte?', 'Safran'],
  ['Wie heißt der rote Samenmantel der Muskatnuss im Gewürzregal?', 'Macis (Muskatblüte)'],
  [
    'Mit welchem Gewürz aus getrockneten Blütenknospen spickt man für Glühwein oft eine Orange?',
    'Gewürznelken',
  ],
  [
    'Welches dunkelrote Gewürz aus gemahlenen Früchten gibt türkischem Zwiebelsalat seine säuerliche Note?',
    'Sumach',
  ],
  ['Wie heißt die japanische Brühe, die man aus Kombu und getrockneten Bonitoflocken zubereitet?', 'Dashi'],
  ['Welche der fünf Grundgeschmacksrichtungen wird durch Glutamat vermittelt?', 'Umami'],
  [
    'Welche Paste aus gemahlenen Samen kommt neben Kichererbsen und Zitronensaft in klassischen Hummus?',
    'Tahini (Sesampaste)',
  ],
  ['Wie heißt das peruanische Gericht, bei dem rohe Fischstücke in Limettensaft marinieren?', 'Ceviche'],
  [
    'Bei welchem spanischen Reisgericht nennt man die knusprige Schicht am Pfannenboden „Socarrat“?',
    'Paella',
  ],
  ['Wie heißt das römische Pastagericht, dessen Name nur Käse und Pfeffer nennt?', 'Cacio e pepe'],
  ['Welche Pasta aus Apulien trägt den italienischen Namen für „kleine Ohren“?', 'Orecchiette'],
  ['Wie heißt die Mischung aus Petersilie, Knoblauch und Zitronenschale für Ossobuco?', 'Gremolata'],
  [
    'Welche klassische Buttersauce zum Steak wird mit Estragon, Schalotten und Weinessig zubereitet?',
    'Sauce béarnaise',
  ],
  [
    'Wie heißt die Bräunungsreaktion zwischen Zuckern und Aminosäuren beim Brotbacken und Braten?',
    'Maillard-Reaktion',
  ],
  ['Ein Ei gleitet ohne Schale ins knapp siedende Wasser. Wie heißt diese Garmethode?', 'Pochieren'],
  [
    'Eine Entenkeule gart langsam im eigenen Fett. Wie heißt diese Technik aus der französischen Küche?',
    'Confieren (Konfieren)',
  ],
  [
    'Wie nennt man es, wenn du nach dem Anbraten den Bratensatz mit Wein vom Pfannenboden löst?',
    'Ablöschen (Deglacieren)',
  ],
  ['Welche Spirituose wird für einen klassischen Negroni mit Campari und rotem Wermut gemischt?', 'Gin'],
  ['Aus welcher Frucht wird der normannische Branntwein Calvados hauptsächlich hergestellt?', 'Äpfel'],
  ['Wie heißt der griechische Wein, der durch Kiefernharz sein typisches Aroma erhält?', 'Retsina'],
  [
    'Für welche italienische Dessertcreme schlägt man Eigelb, Zucker und Marsala im Wasserbad auf?',
    'Zabaione (Zabaglione)',
  ],
]

const musik: [string, string][] = [
  ['Welche österreichische Band veröffentlichte die Alben „Schick Schock“ und „Magic Life“?', 'Bilderbuch'],
  ['Mit welchem Lied holte Udo Jürgens 1966 den ersten Song-Contest-Sieg für Österreich?', 'Merci, Chérie'],
  ['Unter welchem Künstlernamen wurde der Wiener Johann Hölzel weltberühmt?', 'Falco'],
  ['Welche kanadische Sängerin gewann 1988 den Eurovision Song Contest für die Schweiz?', 'Céline Dion'],
  ['Wer gewann den Eurovision Song Contest erst mit „Euphoria“ und dann mit „Tattoo“?', 'Loreen'],
  [
    'Welche Sängerin ist auf Mark Ronsons Cover des Songs „Valerie“ von The Zutons zu hören?',
    'Amy Winehouse',
  ],
  [
    'Welcher Hit von Madonna verwendet das markante Synthesizer-Riff aus ABBAs „Gimme! Gimme! Gimme!“?',
    'Hung Up',
  ],
  ['Welches französische Duo nahm „Get Lucky“ mit Pharrell Williams und Nile Rodgers auf?', 'Daft Punk'],
  [
    'Welche Country-Sängerin schrieb und sang „I Will Always Love You“ lange vor Whitney Houston?',
    'Dolly Parton',
  ],
  ['Welcher britische Musiker kam als Reginald Kenneth Dwight zur Welt?', 'Elton John'],
  ['Welches Instrument spielte der spätere Foo-Fighters-Frontmann Dave Grohl bei Nirvana?', 'Schlagzeug'],
  [
    'Unter welchem Namen machten die übrigen Mitglieder von Joy Division nach dem Tod von Ian Curtis weiter?',
    'New Order',
  ],
  ['Welche Band veröffentlichte „Dreams“ und „The Chain“ auf dem Album „Rumours“?', 'Fleetwood Mac'],
  ['Von welcher britischen Band stammen die Alben „OK Computer“ und „Kid A“?', 'Radiohead'],
  ['Welches Hamburger Hip-Hop-Trio nahm „Nordisch by Nature“ und „Jein“ auf?', 'Fettes Brot'],
  ['Welches Mitglied von Seeed veröffentlichte das Soloalbum „Stadtaffe“?', 'Peter Fox'],
  ['Welcher Rapper erhielt für das Album „DAMN.“ den Pulitzer-Preis für Musik?', 'Kendrick Lamar'],
  ['Wie heißt der Bruder und Produzent von Billie Eilish mit Vornamen?', 'Finneas'],
  ['Welche norwegische Band sang den Titelsong zum Bond-Film „Der Hauch des Todes“?', 'a-ha'],
  ["Wer sang „Writing's on the Wall“ zum James-Bond-Film „Spectre“?", 'Sam Smith'],
  ['Auf welchem Instrument spielte Anton Karas das berühmte Thema aus „Der dritte Mann“?', 'Zither'],
  ['Welches Instrument spielt das markante Riff in Gerry Raffertys „Baker Street“?', 'Saxofon'],
  ['Aus welchem Musical von Andrew Lloyd Webber stammt der Song „Memory“?', 'Cats'],
  ['In welcher Oper tritt der Vogelfänger Papageno auf?', 'Die Zauberflöte'],
  ['Wer komponierte die Oper „Carmen“, in der die „Habanera“ erklingt?', 'Georges Bizet'],
  ['In welcher seiner Sinfonien vertonte Beethoven Schillers „Ode an die Freude“?', 'In der 9. Sinfonie'],
  ['Wie viele Halbtonschritte liegen zwischen dem Grundton und der reinen Quinte darüber?', '7'],
  ['Welche Molltonart hat wie Es-Dur drei b als Vorzeichen?', 'c-Moll'],
  [
    'Drei schwarze Klaviertasten bilden eine Gruppe. Welchen Ton hat die weiße Taste zwischen den zwei linken?',
    'G',
  ],
  [
    'Ein Metronom tickt mit 120 Vierteln pro Minute. Wie viele Sekunden dauern acht Viervierteltakte?',
    '16 Sekunden',
  ],
]

const film: [string, string][] = [
  ['Welcher südkoreanische Film gewann 2020 den Oscar in der Kategorie „Bester Film“?', 'Parasite'],
  [
    'Für welche Figur der „Pate“-Trilogie bekamen sowohl Marlon Brando als auch Robert De Niro einen Oscar?',
    'Vito Corleone',
  ],
  ['Welcher österreichische Regisseur nahm 2013 für „Liebe“ den Auslandsoscar entgegen?', 'Michael Haneke'],
  [
    'In welchem Land findet das entscheidende Pokerturnier in „Casino Royale“ mit Daniel Craig statt?',
    'Montenegro',
  ],
  [
    'Wie heißt der Restaurantkritiker, den Remys Gericht in „Ratatouille“ in seine Kindheit zurückversetzt?',
    'Anton Ego',
  ],
  ['Auf welchem Eisplaneten liegt die Echo-Basis der Rebellen in „Das Imperium schlägt zurück“?', 'Hoth'],
  ['Wer führte beim dritten Harry-Potter-Film „Der Gefangene von Askaban“ Regie?', 'Alfonso Cuarón'],
  ['Wer führte bei „Prinzessin Mononoke“ und „Chihiros Reise ins Zauberland“ Regie?', 'Hayao Miyazaki'],
  [
    'In welchem Jahr landet Marty nach seiner ersten Zeitreise im DeLorean in „Zurück in die Zukunft“?',
    '1955',
  ],
  ['Welches fiktive Metall macht das Königreich Wakanda in „Black Panther“ so reich?', 'Vibranium'],
  ['Welchen realen Erfinder spielt David Bowie in Christopher Nolans „Prestige“?', 'Nikola Tesla'],
  ['Wie heißt der Detektiv, den Daniel Craig in „Knives Out“ und „Glass Onion“ spielt?', 'Benoit Blanc'],
  ['In welcher fiktiven Republik liegt Wes Andersons „Grand Budapest Hotel“?', 'Zubrowka'],
  [
    'Welcher Konzern stellt in Ridley Scotts „Blade Runner“ die Replikanten der Nexus-6-Serie her?',
    'Tyrell Corporation',
  ],
  [
    'Auf Millers Planet in „Interstellar“ vergeht eine Stunde. Wie viele Jahre vergehen dabei auf der Erde?',
    '7 Jahre',
  ],
  ['Welches letzte Wort des Zeitungsmagnaten gibt dem Reporter in „Citizen Kane“ ein Rätsel auf?', 'Rosebud'],
  [
    'Für welchen Film gewannen Jodie Foster und Anthony Hopkins 1992 die beiden Hauptdarsteller-Oscars?',
    'Das Schweigen der Lämmer',
  ],
  ['Wie heißt die fiktive Stadt, in der Truman in „Die Truman Show“ aufwächst?', 'Seahaven'],
  [
    'Wie heißt die Schauspielerin, die in „Lola rennt“ quer durch Berlin läuft, um Manni zu retten?',
    'Franka Potente',
  ],
  [
    'In welchem Film lässt Alex nach dem Mauerfall für seine Mutter die DDR in der Wohnung weiterleben?',
    'Good Bye, Lenin!',
  ],
  ['Wer spielt in „Das Leben der Anderen“ den Stasi-Hauptmann Gerd Wiesler?', 'Ulrich Mühe'],
  [
    'Welchen berühmten Musiker hält Miguel im Pixar-Film „Coco“ zunächst für seinen Ururgroßvater?',
    'Ernesto de la Cruz',
  ],
  [
    'Welcher Ire spielt sowohl Tommy Shelby in „Peaky Blinders“ als auch die Titelrolle in „Oppenheimer“?',
    'Cillian Murphy',
  ],
  [
    'Wie heißt Rileys imaginärer Freund, der in „Alles steht Kopf“ mit Freude in den Abgrund stürzt?',
    'Bing Bong',
  ],
  [
    'Wie heißt der blaue Diamant, den Rose in „Titanic“ an einer Kette trägt?',
    'Herz des Ozeans (Heart of the Ocean)',
  ],
  ['Wie heißt Thors Hammer, den auch Captain America in „Avengers: Endgame“ schwingt?', 'Mjölnir'],
  [
    'Der Film „Schindlers Liste“ ist fast ganz in Schwarz-Weiß. Welche Farbe hat der Mantel des kleinen Mädchens?',
    'Rot',
  ],
  [
    'Auf den Zusammenbruch welches US-Marktes wetten die Investoren im Film „The Big Short“?',
    'Immobilienmarkt (Hypothekenmarkt)',
  ],
  ['Mit welchem Gegenstand prüft Cobb am Ende von „Inception“, ob er noch träumt?', 'Kreisel'],
  ['Welcher Komponist schrieb die Musik zu „Der weiße Hai“, „E.T.“ und „Jurassic Park“?', 'John Williams'],
]

const sport: [string, string][] = [
  [
    'Für welches Team fuhr Niki Lauda, als er 1984 den WM-Titel mit einem halben Punkt Vorsprung gewann?',
    'McLaren',
  ],
  ['Welche italienische Formel-1-Strecke trägt den Spitznamen „Tempel der Geschwindigkeit“?', 'Monza'],
  [
    'Welcher Österreicher gewann 1998 in Nagano nach seinem Sturz in der Abfahrt zweimal Ski-Gold?',
    'Hermann Maier',
  ],
  ['In welchem Salzburger Ort endet die Vierschanzentournee traditionell am Dreikönigstag?', 'Bischofshofen'],
  ['Welche Stadt war 1964 und 1976 Gastgeberin der Olympischen Winterspiele?', 'Innsbruck'],
  [
    'An welcher antiken Stätte in Griechenland wird das olympische Feuer für den Fackellauf entzündet?',
    'Olympia',
  ],
  ['Welches Land rückte 1992 für Jugoslawien nach und wurde dann Fußball-Europameister?', 'Dänemark'],
  ['Wer erzielte 1978 in Córdoba für Österreich den Siegtreffer zum 3:2 gegen Deutschland?', 'Hans Krankl'],
  [
    'Wer verwertete im Fußball-WM-Finale 2014 eine Flanke von André Schürrle zum einzigen Tor der Partie?',
    'Mario Götze',
  ],
  [
    'Welcher Verein gewann 2005 das Champions-League-Finale nach einem 0:3 zur Pause gegen den AC Mailand?',
    'FC Liverpool',
  ],
  ['Wer gewann 1988 im Tennis alle vier Grand-Slam-Turniere und olympisches Gold im Einzel?', 'Steffi Graf'],
  [
    'Wie heißt das einzige Grand-Slam-Turnier im Tennis, das auf Sand ausgetragen wird?',
    'French Open (Roland-Garros)',
  ],
  ['Im Tennis-Tiebreak bis sieben steht es 6:6. Mit welchem Endstand kannst du frühestens gewinnen?', '8:6'],
  ['Mit welcher Laufdistanz endet der Zehnkampf der Männer im Freien?', '1.500 Meter'],
  [
    'Welche Schwimmart folgt beim 200-Meter-Lagenschwimmen im Einzel unmittelbar auf Rücken?',
    'Brustschwimmen',
  ],
  ['Beim olympischen Triathlon schwimmst du 1,5 km und läufst 10 km. Wie weit fährst du Rad?', '40 km'],
  ['Bei welchem Radrennen trägt der Gesamtführende die „Maglia Rosa“?', "Giro d'Italia"],
  [
    'Welche Wertung führt der Träger des weißen Trikots mit roten Punkten bei der Tour de France an?',
    'Bergwertung',
  ],
  [
    'Wie viele Punkte bringt es beim Snooker, die sechs Farben von Gelb bis Schwarz je einmal zu versenken?',
    '27',
  ],
  [
    'Du hast beim Darts 170 Rest und musst auf Doppel ausmachen. Welche drei Treffer brauchst du?',
    'Zweimal Triple 20 und Bullseye',
  ],
  ['Auf welchem Feld steht der weiße König nach der langen Rochade im klassischen Schach?', 'c1'],
  [
    '18 Punkte, 12 Rebounds und 10 Assists in einem Basketballspiel. Wie heißt so eine Leistung?',
    'Triple-Double',
  ],
  ['Auf wie viele Innings ist eine reguläre Partie der Major League Baseball angesetzt?', '9'],
  [
    'Wie heißt beim Curling die Zielzone aus konzentrischen Ringen, in der die Steine punkten können?',
    'Haus (House)',
  ],
  [
    'Du lochst auf einer Par-5-Bahn mit dem zweiten Schlag ein. Wie heißt das Ergebnis im Golf?',
    'Albatros (Double Eagle)',
  ],
  [
    'Nach welchem Trainer ist die Trophäe benannt, die das Siegerteam beim Super Bowl erhält?',
    'Vince Lombardi',
  ],
  [
    'Wie nennt man es im Eishockey auf Englisch, wenn ein Torhüter ein ganzes Spiel ohne Gegentor bleibt?',
    'Shutout',
  ],
  ['Wen besiegte Muhammad Ali 1974 beim „Rumble in the Jungle“ in Kinshasa?', 'George Foreman'],
  [
    'Wie viele Zwei-Minuten-Strafen führen für denselben Spieler im Hallenhandball zur Disqualifikation?',
    '3',
  ],
  ['Wie oft wechselt beim Tischtennis ab dem Spielstand von 10:10 der Aufschlag?', 'Nach jedem Punkt'],
]

const insider: [string, string][] = [
  ['Twitch entstand 2011 aus der Gaming-Sparte welcher Livestreaming-Plattform?', 'Justin.tv'],
  [
    'Wie lautet der englische Titel des ersten YouTube-Videos, in dem Jawed Karim vor Elefanten steht?',
    'Me at the zoo',
  ],
  ['Für welche drei englischen Wörter steht OBS in „OBS Studio“?', 'Open Broadcaster Software'],
  [
    'Wie heißt die Technik, mit der man im Stream eine bestimmte Hintergrundfarbe transparent macht?',
    'Chroma Key (Chroma Keying)',
  ],
  ['Wie hieß die japanische Shiba-Inu-Hündin auf dem ursprünglichen Doge-Meme?', 'Kabosu'],
  ['Wie heißt das weiße Alien mit der Antenne, das Reddit als Maskottchen dient?', 'Snoo'],
  ['Wie heißt das Maskottchen von Discord, dessen Name mit W beginnt?', 'Wumpus'],
  [
    'Der Konami-Code beginnt mit zweimal hoch und zweimal runter. Welche vier Richtungen kommen vor B und A?',
    'Links, rechts, links, rechts',
  ],
  ['Wie viele Obsidianblöcke braucht das kleinste Netherportal in Minecraft ohne die vier Eckblöcke?', '10'],
  ['Welches Pokémon steht im Nationalen Pokédex direkt vor Mew auf Platz 150?', 'Mewtu (Mewtwo)'],
  ['Welche Stadt in „GTA: San Andreas“ ist San Francisco nachempfunden?', 'San Fierro'],
  ['Welches Lied singt GLaDOS im Abspann des ersten „Portal“-Spiels?', 'Still Alive'],
  [
    'Welches epische Monster in „League of Legends“ gibt deinem Team einen Buff, der nahe Vasallen verstärkt?',
    'Baron Nashor',
  ],
  ['Welcher Supermarkt macht Pierres Laden in „Stardew Valley“ Konkurrenz?', 'Joja-Markt (JojaMart)'],
  [
    'Wie heißen die beiden Händler, die in der deutschen Version von „Animal Crossing“ Nooks Laden führen?',
    'Nepp und Schlepp',
  ],
  [
    'Wie heißt die ursprüngliche Raumschiff-Karte in „Among Us“, auf der die Runde in der Cafeteria startet?',
    'The Skeld',
  ],
  [
    'In welches Jahr gelangt Mikkel in der ersten Staffel von „Dark“, als er 2019 in Winden verschwindet?',
    '1986',
  ],
  [
    'Wie heißt die Gruppe, mit der Eddie Munson in „Stranger Things“ Dungeons & Dragons spielt?',
    'Hellfire Club',
  ],
  [
    'Unter welchem Künstlernamen trat Robin in „How I Met Your Mother“ als kanadischer Teenie-Popstar auf?',
    'Robin Sparkles',
  ],
  [
    'Wie heißt die Fast-Food-Kette, die Gus Fring in „Breaking Bad“ als Tarnung dient?',
    'Los Pollos Hermanos',
  ],
  [
    'Für welche Papierfirma arbeitet Michael Scott zu Beginn der US-Version von „The Office“?',
    'Dunder Mifflin',
  ],
  ['Wie nennt Arya Stark das schmale Schwert, das sie von Jon Schnee bekommt?', 'Nadel (Needle)'],
  [
    'Wie heißt Phoebes Song, der in „Friends“ zur Werbung für Katzenstreu wird, im englischen Original?',
    'Smelly Cat',
  ],
  [
    'Welche blinde Erdbändigerin entdeckt in „Avatar - Der Herr der Elemente“ das Metallbändigen?',
    'Toph Beifong',
  ],
  [
    'Wie heißt die Fahrlehrerin, bei der SpongeBob immer wieder durch die Bootsprüfung fällt?',
    'Mrs. Puff (Frau Puff)',
  ],
  [
    'Wofür ist das Wiener Amt zuständig, in dem die Herren Breitfuß und Weber in „MA 2412“ arbeiten?',
    'Weihnachtsdekoration',
  ],
  [
    'Welcher Snack ist die Lieblingsbelohnung des Schäferhunds in der Wiener Krimiserie „Kommissar Rex“?',
    'Wurstsemmel',
  ],
  [
    'Wer ist laut Visitenkarte bei den drei Fragezeichen für „Recherchen und Archiv“ zuständig?',
    'Bob Andrews',
  ],
  ['Wie heißt der fliegende Besen von Bibi Blocksberg?', 'Kartoffelbrei'],
  ['Wie heißt der Hütehund mit der blauen Strickmütze auf der Farm von „Shaun das Schaf“?', 'Bitzer'],
]

function category(name: string, rows: [string, string][]): Category {
  return { name, questions: rows.map(([text, answer]) => ({ text, answer })) }
}

export const builtinPack: Pack = [
  category('Geografie', geografie),
  category('Essen', essen),
  category('Musik', musik),
  category('Film', film),
  category('Sport', sport),
  category('Insider', insider),
]
