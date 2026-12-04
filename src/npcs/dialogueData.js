// Dialogue trees. Each function returns a node: { text, options: [{label, action?, next?}] }.
// Lines change with quest state, money, bikes, district and whether you work at Tony's.
import { POIS, districtAt } from '../world/layout.js';
import { QUESTS } from '../quests/questData.js';
import { fmtMoney, pick } from '../core/utils.js';

const bye = (label = 'See ya!') => ({ label });

function busy(g, npc) {
  const a = g.quests.active;
  return { text: `You've already got something going on (${QUESTS[a.id].title}). Finish that first and come back!`, options: [{ label: 'Abandon my current mission', action: () => g.quests.abandon() }, bye('Right, on it!')] };
}

export function dialogueFor(npc, g) {
  const Q = g.quests;
  if (!npc.giver) return pedDialogue(npc, g);
  switch (npc.id) {
    case 'tony': {
      if (!Q.isDone('restaurant_intro') && Q.active && Q.active.id === 'restaurant_intro') return { text: "The prep station's right behind the counter. Walk over and press E to start your shift, amigo!", options: [bye('On it!')] };
      if (!Q.isDone('restaurant_intro')) {
        const offer = {
          text: "Hungry? Best burritos in Seattle! You look like you can handle a busy shift. Want to work?",
          options: [
            { label: "Yes! Let's do it!", action: () => Q.start('restaurant_intro'), next: { text: "¡Excelente! Customers order at the counter. Read their ticket, add the right ingredients, WRAP it, then SERVE. Fast and accurate means big tips!", options: [bye('Got it!')] } },
            { label: 'Tell me more...', next: () => ({ text: "You earn money for every order. Perfect burritos get tips. The busier it gets, the more customers at once. Pay goes up as you level up!", options: offer.options }) },
            bye('Maybe later.'),
          ],
        };
        return offer;
      }
      const opts = [{ label: 'Put me on the line!', action: () => g.restaurant.startShift() }];
      if (Q.canStart('burrito_rush')) opts.push({ label: 'Any deliveries?', next: { text: 'Three hungry customers are waiting on burritos! Bike them over before they get cold. $40 each plus a speed bonus.', options: [{ label: "I'm on it!", action: () => Q.start('burrito_rush') }, bye('Not now.')] } });
      else if (Q.active) opts.push({ label: 'About my mission...', next: busy(g, npc) });
      opts.push(bye('Just saying hi!'));
      const lvl = g.restaurant.stats.level;
      return { text: pick(Math.random, [`Hey ${g.playerName}! You're a level ${lvl} burrito maker now. Ready for another shift?`, 'The lunch rush is crazy today. Want to jump in?', `Customers keep asking for you, ${g.playerName}!`]), options: opts };
    }
    case 'maya': {
      if (Q.active) return Q.active.id === 'delivery_maya' || Q.active.id === 'courier' ? { text: 'Clock is ticking! Go go go!', options: [bye('Going!')] } : busy(g, npc);
      if (!Q.isDone('delivery_maya')) {
        const node = {
          text: 'Hey, I need someone to deliver a package across town. Interested?',
          options: [
            { label: "Sure, I'll do it.", action: () => Q.start('delivery_maya'), next: { text: "It's for Zoe, by the Space Needle. You've got about two minutes. Don't shake it!", options: [bye('Leaving now!')] } },
            { label: 'How much are you paying?', next: () => ({ text: `${fmtMoney(QUESTS.delivery_maya.reward)} if it gets to Zoe at the Space Needle on time.`, options: node.options.filter((o) => !o.label.startsWith('How')) }) },
            bye('Not right now.'),
          ],
        };
        return node;
      }
      const offer = Q.courierOffer();
      return {
        text: `Got another rush job — ${offer.dest.name}. Pays ${fmtMoney(offer.reward)}. Interested?`,
        options: [{ label: 'Deal!', action: () => Q.start('courier', { dest: offer.dest, reward: offer.reward }) }, bye('Not right now.')],
      };
    }
    case 'zoe': {
      if (Q.isTalkTarget('zoe') && Q.active.id === 'delivery_maya') return { text: "My package! Thank you SO much. Maya always finds the fastest riders.", options: [{ label: 'Happy to help!', action: () => Q.onTalk('zoe') }] };
      if (Q.isTalkTarget('zoe')) return { text: `You found ${Q.discovered.size} landmarks?! You're the best tour guide in Seattle!`, options: [{ label: 'It was fun!', action: () => Q.onTalk('zoe') }] };
      if (Q.active && Q.active.id === 'explorer') return { text: `So far you've discovered ${Q.discovered.size} landmarks. Try the waterfront, the market and up north!`, options: [bye()] };
      if (Q.canStart('explorer')) return {
        text: "First time in Seattle! I want to see EVERYTHING — but I'm lost. Could you scout six landmarks for me?",
        options: [{ label: "Sure, I'll explore!", action: () => Q.start('explorer') }, { label: "What's the reward?", next: { text: `${fmtMoney(QUESTS.explorer.reward)}, plus you get cash for each new place you find!`, options: [{ label: 'Deal!', action: () => Q.start('explorer') }, bye('Maybe later.')] } }, bye('Not now.')],
      };
      return { text: 'The view from up top is incredible. Did you know there\'s an elevator at the base of the Needle?', options: [bye()] };
    }
    case 'jayden': {
      if (Q.isTalkTarget('jayden')) return { text: 'MY BACKPACK! My homework, my snacks... you are a legend!', options: [{ label: 'No problem, little dude.', action: () => Q.onTalk('jayden') }] };
      if (Q.active && Q.active.id === 'lost_backpack') return { text: "It's green with a yellow pocket. Check the circle on your map!", options: [bye()] };
      if (Q.canStart('lost_backpack')) return {
        text: "Um... I lost my backpack somewhere. My mom's gonna be so mad. Can you help me find it?",
        options: [{ label: "I'll find it.", action: () => Q.start('lost_backpack') }, { label: 'What does it look like?', next: { text: "Green, with a yellow pocket. I'll give you all my savings — $200!", options: [{ label: "OK, I'll look.", action: () => Q.start('lost_backpack') }, bye('Sorry, busy.')] } }, bye('Not right now.')],
      };
      return { text: 'Wanna see my kickflip? ...OK it\'s more of a kick-flop.', options: [bye()] };
    }
    case 'rex': {
      if (Q.active) return Q.active.id === 'dirt_challenge' ? { text: 'Quit talking and RIDE!', options: [bye()] } : busy(g, npc);
      const best = Q.best.dirt_challenge;
      const first = !Q.isDone('dirt_challenge');
      return {
        text: first ? "Think you can ride? Hit every checkpoint in my park before the clock runs out. Bring your bike!" : `Back for more? Your best time is ${best ? best.toFixed(1) + 's' : '—'}. Beat it!`,
        options: [{ label: "Let's race!", action: () => Q.start('dirt_challenge') }, { label: 'Any tips?', next: { text: 'Hold W off the ramps, tap SPACE to hop and hold Q for a wheelie. Shift is boost, but it runs out!', options: [{ label: "Let's race!", action: () => Q.start('dirt_challenge') }, bye('Later.')] } }, bye('Not today.')],
      };
    }
    case 'lou': {
      if (Q.isTalkTarget('lou')) return { text: 'Me lucky hat! Thirty years on the water and that bird nearly took it. Here, you earned this.', options: [{ label: 'Aye aye, Captain!', action: () => Q.onTalk('lou') }] };
      if (Q.active && Q.active.id === 'hat_thief') return { text: 'That gull lands every few seconds. Get close when it does!', options: [bye()] };
      if (Q.canStart('hat_thief')) return {
        text: "Blast it all! A seagull swiped my lucky captain's hat and flew off down the waterfront. Help an old sailor out?",
        options: [{ label: "I'll catch that bird!", action: () => Q.start('hat_thief') }, { label: 'How much are you paying?', next: { text: `${fmtMoney(QUESTS.hat_thief.reward)}, and my eternal gratitude.`, options: [{ label: "I'll do it.", action: () => Q.start('hat_thief') }, bye('Not right now.')] } }, bye('Not right now.')],
      };
      return { text: 'The ferry leaves every couple of minutes. Wave if you see it!', options: [bye()] };
    }
    case 'rosa': {
      if (Q.isTalkTarget('rosa')) return { text: 'Ay, mijo, all four crates! Here, for your trouble, and take an apple!', options: [{ label: 'Thanks, Rosa!', action: () => Q.onTalk('rosa') }] };
      if (Q.active && Q.active.id === 'fruit_favor') return { text: 'They rolled all over the sidewalks around the market!', options: [bye()] };
      if (Q.canStart('fruit_favor')) return {
        text: 'My delivery cart tipped over and the fruit crates rolled everywhere! Could you gather them up for me?',
        options: [{ label: 'Of course!', action: () => Q.start('fruit_favor') }, bye('Maybe later.')],
      };
      return { text: 'Fresh cherries today! Best in the whole market.', options: [bye()] };
    }
    case 'dee': return { text: `Welcome to Rain City Moto! Wanna check out the bikes? You've got ${fmtMoney(g.economy.money)} to spend.`, options: [{ label: 'Show me the bikes!', action: () => setTimeout(() => g.dealership.open(), 50) }, bye('Just browsing.')] };
    case 'wrench': {
      const b = g.vehicles.lastRidden && g.vehicles.lastRidden.owned ? g.vehicles.lastRidden : g.vehicles.ownedBikes()[0];
      if (!b) return { text: "No bike? Come back when you've got something to fix!", options: [bye()] };
      const dmg = 100 - b.ctrl.condition, cost = Math.ceil(dmg * 1.5);
      if (dmg < 1) return { text: `Your ${b.def.name} is purring like a kitten. No repairs needed!`, options: [bye()] };
      return {
        text: `Your ${b.def.name} is at ${Math.round(b.ctrl.condition)}% condition. I can fix it up for ${fmtMoney(cost)}.`,
        options: [{ label: `Fix it (${fmtMoney(cost)})`, action: () => { if (g.economy.spend(cost, 'Repair')) { b.ctrl.condition = 100; g.audio.sfx('purchase'); g.ui.toast('Bike repaired to 100%!'); } else g.ui.toast('Not enough cash!', 'warn'); } }, bye('Later.')],
      };
    }
    default: return { text: 'Hey!', options: [bye()] };
  }
}

function pedDialogue(npc, g) {
  const d = districtAt(npc.pos.x, npc.pos.z);
  const lines = {
    downtown: ['Downtown is so busy today.', 'I work up on the 40th floor. Nice view, terrible elevator.', 'Watch out for the buses!'],
    market: ['Have you tried the fish stall? They THROW the fish!', 'Pike Place is my favourite place in the world.', "Tony's burritos are worth the line."],
    waterfront: ['Love the sea breeze down here.', 'The Great Wheel lights up at night.', 'Some fool rode their bike right off the pier last week!'],
    residential: ['Quiet neighbourhood. Well, until you showed up on that bike.', 'My neighbour has like five dirt bikes.', 'The dirt park is up the hill to the north-east.'],
  }[d];
  const extra = [];
  if (g.economy.money > 3000) extra.push("I hear you're the richest rider in town!");
  if (g.restaurant.stats.shifts > 0) extra.push("You're the new burrito maker at Tony's, right?");
  if (g.vehicles.ownedBikes().length >= 3) extra.push("How many bikes does one person need?!");
  const text = pick(Math.random, [...lines, ...extra]);
  const und = Object.entries(POIS).filter(([k, v]) => v.landmark && !g.quests.discovered.has(k));
  return {
    text: `${text}`,
    options: [
      { label: `Nice to meet you, ${npc.name}!`, next: { text: pick(Math.random, ['Likewise! Stay dry out there.', 'Ha, you too! Ride safe.', 'Any friend of Seattle is a friend of mine.']), options: [bye()] } },
      {
        label: 'Any tips around here?',
        next: () => {
          if (!und.length) return { text: "You've seen everything! Maybe try beating Rex's time at the dirt park?", options: [bye('Thanks!')] };
          const [, v] = und[Math.floor(Math.random() * und.length)];
          const dx = v.x - npc.pos.x, dz = v.z - npc.pos.z;
          const dir = (Math.abs(dz) > Math.abs(dx) * 0.5 ? (dz < 0 ? 'north' : 'south') : '') + (Math.abs(dx) > Math.abs(dz) * 0.5 ? (dx > 0 ? '-east' : '-west') : '');
          return { text: `Have you seen the ${v.name}? It's ${dir.replace(/^-/, '')} of here. I'll mark it on your map!`, options: [{ label: 'Thanks!', action: () => g.map.setWaypoint(v.x, v.z, v.name) }] };
        },
      },
      bye('See ya!'),
    ],
  };
}
