// Interface languages. The English text is the key; anything missing here simply stays English,
// which is on purpose for names, crews, places, arcs, films and quotes. {0}, {1} are filled in by tr().
const TH = {
  // page
  'Skip to content': 'ข้ามไปยังเนื้อหา', 'MaxDle home': 'หน้าแรก MaxDle', Main: 'เมนูหลัก', 'Choose a game': 'เลือกเกม',
  Home: 'หน้าแรก', Daily: 'รายวัน', Practice: 'ฝึกเล่น', Logbook: 'บันทึก', Settings: 'ตั้งค่า',
  "The game didn't load. Check your connection and reload the page.": 'โหลดเกมไม่สำเร็จ ตรวจสอบอินเทอร์เน็ตแล้วโหลดหน้านี้ใหม่',
  'Name the mystery character. Every guess gives you a row of clues.': 'ทายตัวละครปริศนา ทุกครั้งที่ทายจะได้คำใบ้เพิ่มหนึ่งแถว',
  'Endless practice': 'ฝึกเล่นไม่จำกัด', 'Reading the clues': 'วิธีอ่านคำใบ้', 'Practice level': 'ระดับการฝึก', 'Give up': 'ยอมแพ้',
  'Guess a character': 'ทายตัวละคร', 'Type a name or pick from the list': 'พิมพ์ชื่อภาษาอังกฤษ', Guess: 'ทาย', Characters: 'ตัวละคร',
  Hints: 'คำใบ้พิเศษ', 'What you know so far': 'สิ่งที่รู้แล้ว', 'First appearance': 'ปรากฏตัวครั้งแรก', 'Your guesses, newest first': 'ที่ทายไปแล้ว ล่าสุดอยู่บนสุด',
  'Your guesses land here. Start with anyone you know well: a wrong guess still narrows things down.': 'ตัวละครที่ทายจะแสดงตรงนี้ เริ่มจากตัวที่รู้จักดีก่อนได้เลย ทายผิดก็ยังช่วยตัดตัวเลือก',
  'Your own results, saved in this browser.': 'ผลการเล่นของคุณ บันทึกไว้ในเบราว์เซอร์นี้',
  Animations: 'ภาพเคลื่อนไหว', 'Tile flips, reveals and the moving scenery.': 'การพลิกช่อง การเฉลย และฉากที่เคลื่อนไหว',
  'Clue summary': 'สรุปคำใบ้', 'The wanted poster or case file that sums up what your guesses prove. Turn it off for a harder game.': 'ใบประกาศจับหรือแฟ้มคดีที่สรุปสิ่งที่รู้จากการทาย ปิดได้ถ้าอยากให้ยากขึ้น',
  'Saved progress': 'ข้อมูลที่บันทึกไว้', 'Deletes your rounds, streaks and logbooks for every game from this browser. Your name and leaderboard scores stay.': 'ลบรอบที่เล่น สถิติต่อเนื่อง และบันทึกของทุกเกมออกจากเบราว์เซอร์นี้ ชื่อและคะแนนอันดับทั่วโลกยังอยู่',
  'Move to another device': 'ย้ายไปเครื่องอื่น', 'Copy your code here and paste it on the other device to keep your name and leaderboard scores. Keep it private: anyone who has it can play as you.': 'คัดลอกรหัสจากเครื่องนี้ไปวางในเครื่องใหม่ จะได้ชื่อและคะแนนอันดับทั่วโลกเดิม ห้ามส่งให้คนอื่น เพราะใครมีรหัสนี้ก็เล่นเป็นคุณได้',
  'Copy code': 'คัดลอกรหัส', 'Code from another device': 'รหัสจากเครื่องอื่น', 'Use code': 'ใช้รหัส', 'Pick a name on the Friends page first.': 'ไปตั้งชื่อที่หน้าเพื่อนก่อน', 'Copied. Paste it in Settings on the other device.': 'คัดลอกแล้ว เอาไปวางในหน้าตั้งค่าของอีกเครื่อง',
  "That code doesn't work. Copy a new one on the other device.": 'รหัสนี้ใช้ไม่ได้ ลองคัดลอกใหม่จากอีกเครื่อง', 'Play as {0}?': 'เล่นเป็น {0} ไหม?', 'This browser stops being {0}. Copy its code first if you want to come back to it.': 'เบราว์เซอร์นี้จะไม่ได้เป็น {0} อีก ถ้าอยากกลับมาใช้ ให้คัดลอกรหัสเก็บไว้ก่อน', 'Done. You now play as {0}.': 'เรียบร้อย ตอนนี้คุณเล่นเป็น {0}',
  'Delete progress': 'ลบข้อมูล', Deleted: 'ลบแล้ว', Cancel: 'ยกเลิก',

  // games and levels
  "Who's that pirate?": 'โจรสลัดคนนี้คือใคร?', "Who's behind the mask?": 'ใครอยู่หลังหน้ากาก?', Wanted: 'ประกาศจับ', 'Name unknown': 'ไม่ทราบชื่อ', 'Case file': 'แฟ้มคดี', 'Identity unknown': 'ไม่ทราบตัวตน',
  'Your voyage': 'การเดินทางของคุณ', 'Your record': 'สถิติของคุณ', 'First appears: ': 'ปรากฏตัวครั้งแรก: ', 'First seen: ': 'ปรากฏตัวครั้งแรก: ',
  'Spoilers: clues use the latest manga chapters.': 'มีสปอยล์: คำใบ้อ้างอิงจากมังงะตอนล่าสุด',
  'Spoilers: covers films and shows up to VisionQuest, but not Avengers: Doomsday, so Status is from before that film.': 'มีสปอยล์: รวมหนังและซีรีส์ถึง VisionQuest แต่ไม่รวม Avengers: Doomsday สถานะจึงเป็นของก่อนหนังเรื่องนั้น',
  'MaxDle is a fan project, not affiliated with {0}. Character data and images from the ': 'MaxDle เป็นผลงานของแฟน ไม่เกี่ยวข้องกับ {0} ข้อมูลและภาพตัวละครจาก ', ' (text CC BY-SA).': ' (ข้อความ CC BY-SA)', 'Quotes also from {0}.': 'คำพูดบางส่วนจาก {0}',
  'Well-known': 'ตัวดัง', 'The famous faces': 'ตัวละครที่ใครก็รู้จัก', 'Deep cuts': 'แฟนตัวจริง', 'For regular readers': 'สำหรับคนที่ติดตามประจำ', Everyone: 'ทุกตัว', Brutal: 'โหดมาก', '{0} characters': '{0} ตัวละคร',

  // counting
  '# guess': '{0} ครั้ง', '# more guess': 'ทายอีก {0} ครั้ง', '# hint': 'ใช้คำใบ้พิเศษ {0} อัน', '# possible arc': 'เป็นไปได้ {0} ภาค', '# possible title': 'เป็นไปได้ {0} เรื่อง', '# round': '{0} รอบ',
  '{0} h {1} min': '{0} ชม. {1} นาที', '{0} min': '{0} นาที',

  // round
  match: 'ตรง', 'partly right': 'ตรงบางส่วน', wrong: 'ผิด', 'answer is higher or later': 'คำตอบมากกว่าหรือมาทีหลัง', 'answer is lower or earlier': 'คำตอบน้อยกว่าหรือมาก่อน',
  'Match. The answer has this too.': 'ตรง คำตอบก็เป็นแบบนี้', 'Partly right: related, or some of it matches.': 'ตรงบางส่วน หรือมีความเกี่ยวข้องกัน', 'Wrong. Cross it off.': 'ผิด ตัดทิ้งได้เลย',
  'The answer is higher, or comes later.': 'คำตอบมากกว่า หรือมาทีหลัง', 'The answer is lower, or comes earlier.': 'คำตอบน้อยกว่า หรือมาก่อน',
  'A new day started, so here is a new character.': 'ขึ้นวันใหม่แล้ว นี่คือตัวละครใหม่', "Every clue matches, but it isn't {0}. Someone very similar!": 'คำใบ้ตรงหมด แต่ไม่ใช่ {0} เป็นตัวที่คล้ายกันมาก!',
  'Leave this round?': 'ออกจากรอบนี้ไหม?', 'You have {0} in your current practice round. Starting another level drops it.': 'รอบฝึกนี้ทายไปแล้ว {0} ถ้าเริ่มระดับอื่น รอบนี้จะหายไป', 'Start new round': 'เริ่มรอบใหม่',
  '{0} daily #{1}': '{0} รายวัน #{1}', '{0} practice': 'ฝึกเล่น {0}', 'daily #{0}': 'รายวัน #{0}', practice: 'ฝึกเล่น',
  'Round finished.': 'จบรอบแล้ว', '{0} so far. No limit.': 'ทายไปแล้ว {0} ไม่จำกัดจำนวน', 'Guess as many times as you like.': 'ทายได้ไม่จำกัดจำนวนครั้ง',
  'Your guess': 'ที่ทาย', 'could be any arc': 'เป็นได้ทุกภาค', 'could be any title': 'เป็นได้ทุกเรื่อง', '{0} to {1}': '{0} ถึง {1}', 'Arc found': 'เจอภาคแล้ว', 'Title found': 'เจอเรื่องแล้ว',
  'Blurry picture': 'ภาพเบลอ', Quote: 'คำพูด', 'Clearer picture': 'ภาพชัดขึ้น', 'Open hint': 'เปิดคำใบ้', '{0} of the answer': '{0}ของคำตอบ',
  'Found in {0}': 'ทายถูกใน {0}', 'It was {0}': 'คำตอบคือ {0}', 'Streak {0}, best {1}. Next character in ': 'ต่อเนื่อง {0} วัน สูงสุด {1} วัน ตัวละครถัดไปในอีก ',
  '{0} is in your logbook.': 'เพิ่ม {0} ลงในบันทึกแล้ว', 'The trail went cold. Try another one.': 'ตามรอยไม่สำเร็จ ลองตัวใหม่ดูนะ',
  'Next steps': 'ทำอะไรต่อ', 'Play practice': 'ไปฝึกเล่น', 'Next character': 'ตัวละครถัดไป', 'Copy result': 'คัดลอกผล', Copied: 'คัดลอกแล้ว', 'Copy your result:': 'คัดลอกผลของคุณ:', 'gave up': 'ยอมแพ้',
  'You already guessed {0}.': 'ทาย {0} ไปแล้ว', 'No character matches "{0}". Try a first name, last name or nickname.': 'ไม่พบ "{0}" ลองพิมพ์ชื่อ นามสกุล หรือฉายาเป็นภาษาอังกฤษ',
  'Type a name or pick someone from the list first.': 'พิมพ์ชื่อหรือเลือกจากรายชื่อก่อน',
  'Give up?': 'ยอมแพ้ไหม?', 'This shows the answer and ends your daily streak.': 'จะเฉลยคำตอบ และสถิติต่อเนื่องรายวันจะสิ้นสุด', 'This shows the answer and ends the round.': 'จะเฉลยคำตอบและจบรอบนี้', 'Show the answer': 'ดูเฉลย',

  // friends
  Friends: 'เพื่อน', 'Play with friends': 'เล่นกับเพื่อน', 'Create or join a room': 'สร้างหรือเข้าห้อง', 'Up to 8 players': 'สูงสุด 8 คน', Players: 'ผู้เล่น',
  'Make a room, send the link, and play the same round at the same time.': 'สร้างห้อง ส่งลิงก์ให้เพื่อน แล้วเล่นรอบเดียวกันพร้อมกัน',
  'Your name': 'ชื่อของคุณ', 'Room code': 'รหัสห้อง', 'Did a friend send you four letters? Type them here.': 'เพื่อนส่งรหัส 4 ตัวอักษรมาให้? พิมพ์ตรงนี้เลย', 'Join a room': 'เข้าห้อง', Join: 'เข้าห้อง', 'Create a room': 'สร้างห้อง', Level: 'ระดับ',
  'Room {0}': 'ห้อง {0}', 'Connecting...': 'กำลังเชื่อมต่อ...', 'Start the race': 'เริ่มแข่ง', 'Next round': 'รอบต่อไป', 'Copy invite link': 'คัดลอกลิงก์ชวนเพื่อน', 'Leave room': 'ออกจากห้อง',
  'Send the link to your friends, then start.': 'ส่งลิงก์ให้เพื่อน แล้วกดเริ่ม', 'Waiting for {0} to start.': 'รอ {0} กดเริ่ม', 'Connection lost. Trying again...': 'การเชื่อมต่อหลุด กำลังลองใหม่...',
  Away: 'ไม่อยู่', 'Gave up': 'ยอมแพ้', Host: 'หัวห้อง', Ready: 'พร้อม', ' (you)': ' (คุณ)', Points: 'แต้ม', 'first to {0} points wins': 'ใครถึง {0} แต้มก่อนชนะ', 'Play again': 'เล่นใหม่', 'Everyone starts again at 0 points.': 'ทุกคนเริ่มใหม่ที่ 0 แต้ม',
  '🏆 You are the champion with {0} points!': '🏆 คุณเป็นแชมป์! ได้ {0} แต้ม', '🏆 {0} is the champion with {1} points!': '🏆 {0} เป็นแชมป์! ได้ {1} แต้ม', '# player': '{0} คน',
  '{0} found it first. Keep going: finding it now is worth {1}.': '{0} ทายถูกก่อนแล้ว เล่นต่อได้ ทายถูกตอนนี้ได้ {1}', '# point': '{0} แต้ม', 'You get {0}.': 'คุณได้ {0}', '{0} was first.': '{0} ทายถูกเป็นคนแรก', 'You were first: {0} for you!': 'คุณทายถูกคนแรก ได้ {0}!', 'Nobody has found it yet.': 'ยังไม่มีใครทายถูก',
  'Start the next round?': 'เริ่มรอบต่อไปไหม?', 'Still searching: {0}. Their round ends now.': 'ยังทายอยู่ {0} รอบของพวกเขาจะจบทันที',
  'That room does not exist or has closed.': 'ไม่มีห้องนี้ หรือห้องปิดไปแล้ว', 'That room is full.': 'ห้องเต็มแล้ว', 'Someone already uses that name. Pick another one.': 'ชื่อนี้มีคนใช้แล้ว ลองชื่ออื่น', 'Names can\'t contain . $ # [ ] or /': 'ชื่อใช้ . $ # [ ] หรือ / ไม่ได้', "That didn't work. Check your connection and try again.": 'ไม่สำเร็จ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่',
  'Your game is out of date. Reload the page.': 'เกมเป็นเวอร์ชันเก่า โหลดหน้านี้ใหม่',

  'Game mode': 'โหมดเกม', 'First to find': 'แข่งทายเร็วสุด', 'One mystery character with clues. The first to name it gets 3 points, the second 2, everyone after that 1.': 'ตัวละครปริศนาหนึ่งตัวพร้อมคำใบ้ ทายถูกคนแรกได้ 3 แต้ม คนที่สอง 2 คนต่อไปคนละ 1',
  'Name them fast': 'แข่งบอกชื่อ', 'Name the characters in the pictures. The most names before time runs out wins. You set the time in the room.': 'ดูรูปแล้วตอบว่าคือใคร ใครตอบถูกเยอะสุดก่อนหมดเวลาชนะ ตั้งเวลาได้ในห้อง',
  'Time for the round': 'เวลาของรอบ', '# second': '{0} วินาที', '# minute': '{0} นาที',
  'Who is this?': 'นี่คือใคร?', 'Type the name, then press Enter': 'พิมพ์ชื่อภาษาอังกฤษ แล้วกด Enter', Skip: 'ข้าม', 'Get ready': 'เตรียมตัว', 'Not {0}. Try again or skip.': 'ไม่ใช่ {0} ลองใหม่หรือกดข้าม', 'That was {0}.': 'นั่นคือ {0}',
  'Characters in this round': 'ตัวละครในรอบนี้', 'Time is up.': 'หมดเวลาแล้ว', 'You named {0}': 'คุณตอบถูก {0} ตัว', 'Nobody scored this round.': 'รอบนี้ไม่มีใครได้คะแนน', 'You won. One point for you!': 'คุณชนะ ได้ 1 แต้ม!', '{0} won with {1}.': '{0} ชนะ ตอบถูก {1} ตัว', '# name': 'ถูก {0} ตัว',
  'Global leaderboard': 'อันดับทั่วโลก', 'Everyone who plays in rooms. Rounds with at least two players count.': 'ทุกคนที่เล่นในห้อง นับเฉพาะรอบที่มีผู้เล่นอย่างน้อย 2 คน', 'Sort by': 'เรียงตาม', Wins: 'ชนะ', Rounds: 'เล่น (รอบ)', Guesses: 'เดา (ครั้ง)', Name: 'ชื่อ', 'Loading...': 'กำลังโหลด...', 'Nobody is here yet. Play a round with a friend to be the first.': 'ยังไม่มีใครในตาราง เล่นกับเพื่อนสักรอบเพื่อเป็นคนแรก',

  // home and logbook
  'Daily streak': 'ต่อเนื่อง (วัน)', 'Best streak': 'ต่อเนื่องสูงสุด', Found: 'ทายถูก', 'Average guesses': 'ทายเฉลี่ย',
  "Today's result": 'ผลของวันนี้', "Continue today's daily": 'เล่นรายวันต่อ', "Play today's daily": 'เล่นรายวันของวันนี้', 'Next in ': 'ตัวต่อไปในอีก ', '{0} so far': 'ทายไปแล้ว {0}', 'Character #{0}': 'ตัวละคร #{0}',
  'Open your logbook': 'เปิดบันทึก', 'Finish a round and your results start here.': 'เล่นจบหนึ่งรอบแล้วผลจะแสดงที่นี่',
  'Nothing logged yet. Every character you find gets pinned here.': 'ยังไม่มีบันทึก ตัวละครที่ทายถูกจะแสดงที่นี่',
  '{0} or more': '{0} ขึ้นไป', '{0} played, {1} given up.': 'เล่นไป {0} ยอมแพ้ {1} รอบ', 'Guesses needed': 'จำนวนครั้งที่ใช้ทาย', 'Characters found: {0} of {1}': 'ตัวละครที่ทายถูก: {0} จาก {1}',
  'Delete all progress?': 'ลบข้อมูลทั้งหมดไหม?', "Your rounds, streaks and logbooks for every game are removed from this browser. This can't be undone.": 'รอบที่เล่น สถิติต่อเนื่อง และบันทึกของทุกเกมจะถูกลบออกจากเบราว์เซอร์นี้ และกู้คืนไม่ได้',

  // clue names
  Gender: 'เพศ', Affiliation: 'สังกัด', 'Devil Fruit': 'ผลปีศาจ', Haki: 'ฮาคิ', 'Last Bounty': 'ค่าหัวล่าสุด', Height: 'ส่วนสูง', Origin: 'ถิ่นกำเนิด', 'First arc': 'ภาคแรกที่ปรากฏ',
  Species: 'เผ่าพันธุ์', Universe: 'จักรวาล', 'First seen': 'ปรากฏครั้งแรก', Superpower: 'พลังพิเศษ', Weapon: 'อาวุธ', Status: 'สถานะ', Alignment: 'ฝ่าย', 'Movies / series': 'หนัง / ซีรีส์',
  // clue phrases
  'Tied to ': 'เกี่ยวข้องกับ ', 'Close to ': 'ใกล้เคียงกับ ', 'Partly ': 'ตรงบางส่วน: ', 'Shares one with ': 'มีเรื่องร่วมกับ ', 'Over ': 'มากกว่า ', 'Under ': 'น้อยกว่า ', 'After ': 'หลัง ', 'Before ': 'ก่อน ',
  'After {0}, before {1}': 'หลัง {0} ก่อน {1}', ' cm': ' ซม.', ' +{0} more': ' +อีก {0}', None: 'ไม่มี', Unknown: 'ไม่ทราบ',
  // clue values
  Male: 'ชาย', Female: 'หญิง', Fluid: 'ไม่ตายตัว', 'Other / unknown': 'อื่น ๆ / ไม่ทราบ', Alive: 'มีชีวิต', Deceased: 'เสียชีวิต', Destroyed: 'ถูกทำลาย', Hero: 'ฮีโร่', Villain: 'วายร้าย', 'Anti-hero': 'แอนตี้ฮีโร่', Neutral: 'เป็นกลาง', 'Other universe': 'จักรวาลอื่น',
  Paramecia: 'พารามีเซีย', Zoan: 'โซออน', Logia: 'โลเกีย', 'Mythical Zoan': 'โซออนมายา', 'Ancient Zoan': 'โซออนโบราณ', Observation: 'สังเกต', Armament: 'เกราะ', Conqueror: 'ราชันย์',
  'Grand Line': 'แกรนด์ไลน์', 'East Blue': 'อีสต์บลู', 'West Blue': 'เวสต์บลู', 'North Blue': 'นอร์ธบลู', 'South Blue': 'เซาธ์บลู', 'Sky Islands': 'เกาะแห่งท้องฟ้า', 'Calm Belt': 'คาล์มเบลต์', 'Red Line': 'เรดไลน์',
  Human: 'มนุษย์', Humans: 'มนุษย์', Inhuman: 'อินฮิวแมน', Mutant: 'มนุษย์กลายพันธุ์', Asgardian: 'แอสการ์ด', 'Artificial Intelligence': 'ปัญญาประดิษฐ์', 'Frost Giant': 'ยักษ์น้ำแข็ง', 'Zombified Human': 'มนุษย์ซอมบี้', Dog: 'สุนัข', Robot: 'หุ่นยนต์', Dragon: 'มังกร', Demon: 'ปีศาจ', Cyborg: 'ไซบอร์ก', Werewolf: 'มนุษย์หมาป่า', 'Human Ghost': 'วิญญาณมนุษย์', 'Dark Elf': 'ดาร์กเอลฟ์', 'Human Hybrid': 'ลูกผสมมนุษย์',
  'Super strength': 'พละกำลังเหนือมนุษย์', Healing: 'ฟื้นฟูร่างกาย', Energy: 'พลังงาน', Magic: 'เวทมนตร์', 'Mind powers': 'พลังจิต', Elements: 'ควบคุมธาตุ', Flight: 'บินได้', 'Other power': 'พลังอื่น', Teleport: 'เทเลพอร์ต', 'Super senses': 'ประสาทสัมผัสเหนือมนุษย์', 'Reality warping': 'บิดเบือนความจริง', Shapeshifting: 'แปลงร่าง', 'Super intellect': 'อัจฉริยะ',
  'Time powers': 'พลังเวลา', 'Machine control': 'ควบคุมเครื่องจักร', 'Size changing': 'ย่อขยายร่าง', Phasing: 'ทะลุสิ่งของ', Invisibility: 'ล่องหน', 'Super speed': 'ความเร็วเหนือมนุษย์', 'Wall-crawling': 'ไต่กำแพง', 'Super agility': 'คล่องแคล่วเหนือมนุษย์', 'Long life': 'อายุยืน', Illusions: 'ภาพลวงตา', Stretching: 'ยืดร่างกาย',
  Gun: 'ปืน', 'Spear or staff': 'หอกหรือไม้เท้า', Sword: 'ดาบ', Knife: 'มีด', Explosives: 'ระเบิด', Hammer: 'ค้อน', 'Energy weapon': 'อาวุธพลังงาน', Shield: 'โล่', 'Bow or arrow': 'ธนู', Axe: 'ขวาน', Taser: 'เครื่องช็อตไฟฟ้า', Gauntlets: 'ถุงมืออาวุธ', Club: 'กระบอง', 'Whip or chain': 'แส้หรือโซ่', 'Power armor': 'ชุดเกราะ', Claws: 'กรงเล็บ', Webs: 'ใยแมงมุม', 'Ten Rings': 'เท็นริงส์', Wings: 'ปีก', 'Infinity Stones': 'มณีอินฟินิตี้', Drones: 'โดรน', 'Mechanical arms': 'แขนกล',
  American: 'อเมริกัน', British: 'อังกฤษ', Russian: 'รัสเซีย', Soviet: 'โซเวียต', Chinese: 'จีน', Wakandan: 'วาคานด้า', Canadian: 'แคนาดา', 'Nazi German': 'นาซีเยอรมัน', Irish: 'ไอร์แลนด์', Japanese: 'ญี่ปุ่น', 'New Asgardian': 'นิวแอสการ์ด', Jamaican: 'จาเมกา', Pakistani: 'ปากีสถาน', Sokovian: 'โซโคเวีย', Italian: 'อิตาลี', 'Puerto Rican': 'เปอร์โตริโก', Peruvian: 'เปรู', French: 'ฝรั่งเศส', Australian: 'ออสเตรเลีย', German: 'เยอรมัน', Afghan: 'อัฟกานิสถาน', Mexican: 'เม็กซิโก', Norwegian: 'นอร์เวย์', Greek: 'กรีซ', Egyptian: 'อียิปต์', 'Ancient Egyptian': 'อียิปต์โบราณ', Indian: 'อินเดีย', Colombian: 'โคลอมเบีย', Haitian: 'เฮติ', Brazilian: 'บราซิล', Nepalese: 'เนปาล', Cuban: 'คิวบา', 'South African': 'แอฟริกาใต้', Portuguese: 'โปรตุเกส', Swiss: 'สวิตเซอร์แลนด์', Belgian: 'เบลเยียม', 'South Korean': 'เกาหลีใต้', Spanish: 'สเปน', Iranian: 'อิหร่าน', Dutch: 'เนเธอร์แลนด์', Polish: 'โปแลนด์',
};

// The player's choice, or Thai when the browser itself is in Thai.
const lang = typeof document === 'undefined' ? 'en' : (() => {
  let l; try { l = localStorage.getItem('wtp-lang'); } catch {}
  return l === 'th' || l === 'en' ? l : /^th\b/i.test(navigator.language) ? 'th' : 'en';
})();
const tr = (text, ...fill) => (lang === 'th' && TH[text] || text).replace(/\{(\d)\}/g, (_, i) => fill[i]);

if (typeof document !== 'undefined') {
  document.documentElement.lang = lang;
  if (lang === 'th') { // texts written in index.html
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) { const n = walk.currentNode, s = n.data.trim(); if (TH[s]) n.data = n.data.replace(s, () => TH[s]); }
    for (const a of ['aria-label', 'placeholder']) document.querySelectorAll(`[${a}]`).forEach(e => e.setAttribute(a, tr(e.getAttribute(a))));
  }
  const b = document.getElementById('lang');
  b.querySelector(`[lang=${lang}]`).className = 'on';
  b.setAttribute('aria-label', lang === 'th' ? 'Switch to English' : 'เปลี่ยนเป็นภาษาไทย');
  b.onclick = () => { // rounds are saved after every guess, so reloading loses nothing
    try { localStorage.setItem('wtp-lang', lang === 'th' ? 'en' : 'th'); } catch {}
    location.reload();
  };
}
if (typeof module !== 'undefined') module.exports = { TH, tr };
