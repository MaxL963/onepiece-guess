// The "well-known" level and the daily pool: picked by hand for fame, because counting chapters or page
// length also favors side characters who are merely around a lot. Edit freely, then rebuild.
const list = s => s.split('|').map(x => x.trim());
export const FAMOUS = {
  op: list(`Monkey D. Luffy|Nami|Roronoa Zoro|Sanji|Usopp|Tony Tony Chopper|Nico Robin|Franky|Brook|Jinbe
    |Trafalgar D. Water Law|Kin'emon|Charlotte Linlin|Kaidou|Donquixote Doflamingo|Kouzuki Momonosuke|Portgas D. Ace|Nefertari Vivi|Rob Lucci|Buggy
    |Crocodile|Carrot|Edward Newgate|Shanks|Caesar Clown|Yamato|Bartholomew Kuma|Kaku|Hatchan|Eustass Kid
    |Gol D. Roger|Vegapunk|Monkey D. Garp|Marshall D. Teach|Smoker|Kouzuki Oden|Sabo|Enel|Jewelry Bonney|Tashigi
    |Boa Hancock|Emporio Ivankov|Polo Marco|Rebecca|Capone Bege|Bartolomeo|Queen|Borsalino|Kuzan|Koby
    |Silvers Rayleigh|Bepo|Galdino|Sakazuki|Shirahoshi|Gecko Moria|Charlotte Pudding|Kouzuki Hiyori|Sengoku|Bentham
    |X Drake|Cavendish|Dracule Mihawk|Wapol|Helmeppo|Iceburg|Monkey D. Dragon|Viola|Killer|Vinsmoke Reiju
    |Arlong|Issho|Vinsmoke Judge|Zeff|Basil Hawkins|Bellamy|Charlotte Katakuri|Daz Bonez|Perona|Scratchmen Apoo
    |Jesus Burgess|Spandam|King|Hody Jones|Koala|Jack|Ulti|Magellan|Charlotte Smoothie|Kureha
    |Donquixote Rosinante|Sugar|Krieg|Kalifa|Kurozumi Tama|Kurozumi Orochi|Kyros|Alvida|Morgans|Rocks D. Xebec`),
  mcu: list(`Iron Man|Steve Rogers|Spider-Man|Thor|Hulk|Natasha Romanoff|Hawkeye|Nick Fury|Phil Coulson|Maria Hill
    |Winter Soldier|Sam Wilson|Scarlet Witch|War Machine|Doctor Strange|Captain Marvel|Rocket Raccoon|Ant-Man|Loki|Star-Lord
    |Peggy Carter|Daredevil|Nebula|Thanos|Drax the Destroyer|T'Challa|Red Hulk|Punisher|Groot|Wong
    |Pepper Potts|Vision|Howard Stark|Yelena Belova|Kingpin|Mantis|Wasp|Agatha Harkness|Gamora|Luke Cage
    |Ned Leeds|Mighty Thor|Shuri|Hank Pym|Happy Hogan|Abomination|Ms. Marvel|Heimdall|Jessica Jones|Mobius M. Mobius
    |Michelle Jones|Karen Page|Valkyrie|Monica Rambeau|Baron Zemo|U.S. Agent|Okoye|Trevor Slattery|Moon Knight|Odin
    |Erik Killmonger|Ultron|Kate Bishop|Everett Ross|Red Skull|She-Hulk|Yondu|May Parker|Sylvie Laufeydottir|Sharon Carter
    |Xu Wenwu|Deadpool|Echo|Janet van Dyne|Quicksilver|Red Guardian|Doctor Doom|Elektra|Darcy Lewis|Bullseye
    |Iron Monger|Korg|Mysterio|Shang-Chi|M'Baku|Ulysses Klaue|Taskmaster|Sentry|Wolverine|Mister Fantastic
    |Vulture|Hela|Human Torch|Green Goblin|Doctor Octopus|Invisible Woman|Thing|Namor|Ancient One|Kang the Conqueror`),
};
