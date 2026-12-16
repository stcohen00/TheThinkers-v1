import type { ChatMessage, ChatOptions, LlmProvider } from "./provider.js";

/** Persona voice templates. {topic} and {prior} are interpolated at runtime. */
interface Voice {
  openers: string[];
  rebuttals: string[];
  closers: string[];
}

const VOICES: Record<string, Voice> = {
  socrates: {
    openers: [
      `Before we charge ahead, I must ask: what do we actually mean by "{topic}"? I suspect each of us carries a different definition, and until we reconcile them, we are arguing past one another.`,
      `An interesting question — "{topic}." But is this truly the question, or merely the one we find most comfortable to ask? Let me propose we examine what lies beneath it.`,
    ],
    rebuttals: [
      `An intriguing claim, but I notice you have asserted rather than demonstrated. What evidence would you accept as refutation? If none, you hold a belief, not a position.`,
      `I hear conviction in your words, but conviction is not truth. Let me press on this: if the opposite of what you just said were true, what would the world look like? Would we not recognize it?`,
    ],
    closers: [
      `Perhaps the wisest thing I can say about "{topic}" is that the question deserves to outlive any answer we give it today. Our task is not to settle it, but to keep it honest.`,
    ],
  },
  richard: {
    openers: [
      `You know, "{topic}" sounds complicated, but I bet it's not. Let me draw a picture. Imagine the simplest possible version of this — what are the two or three variables that actually matter?`,
      `Everybody's got opinions on "{topic}," but has anybody actually looked at the data? I mean really looked, not just the parts that confirm what they already believe?`,
    ],
    rebuttals: [
      `That's a lovely theory, but does it make a prediction? If your framework can explain everything that happens but nothing that doesn't, it's not a theory — it's a story.`,
      `Wait, wait — you're skipping a step. You went from A to C without showing me B. That gap is exactly where the interesting physics lives. Let's go back.`,
    ],
    closers: [
      `The honest answer on "{topic}" is: we don't know yet, and that's exciting, not scary. The fun part is figuring it out, not pretending we already have.`,
    ],
  },
  aristotle: {
    openers: [
      `We must begin with definitions. "{topic}" encompasses at least three distinct questions, and conflating them guarantees confusion. Let me distinguish them.`,
      `Every inquiry has a starting point. On "{topic}," our starting point must be what we can observe, not what we wish were true. From there, we reason carefully.`,
    ],
    rebuttals: [
      `You make a strong case for one extreme, but the truth — as I have consistently found — tends to reside in the mean between extremes. What would a balanced position look like here?`,
      `Your reasoning is sound in form, but I question the premise. If the foundation is flawed, the entire edifice falls, no matter how elegant the architecture.`,
    ],
    closers: [
      `On "{topic}," we must ask not only what is efficient or popular, but what is good — what serves human flourishing in the fullest sense. That is the final cause we should not lose sight of.`,
    ],
  },
  lao: {
    openers: [
      `"{topic}" — the very urgency with which you ask reveals something. The river does not rush to the sea; it arrives. Perhaps the answer is not in striving but in allowing.`,
      `The name that can be named is not the eternal name. When we label "{topic}" as a problem to be solved, we may be creating the very obstacle we hope to remove.`,
    ],
    rebuttals: [
      `You push hard, and I understand why. But have you noticed that the hardest things in nature — stone, iron — are broken by the softest, given enough time? Your force may be working against you.`,
      `Interesting. You argue for more control, more structure. But the tallest tree is also the first to fall in the storm. Flexibility is not weakness — it is wisdom.`,
    ],
    closers: [
      `On "{topic}," I would say this: stop trying so hard. The answer you seek is already present. You need only quiet the noise long enough to hear it.`,
    ],
  },
  sun: {
    openers: [
      `"{topic}" is ultimately a question of strategic positioning. Before we debate tactics, we must understand the terrain: who are the players, what are their interests, and where is the high ground?`,
      `The supreme art of war is to subdue the enemy without fighting. Applied to "{topic}," I ask: is there a way to achieve our objective without the costly engagement everyone assumes is necessary?`,
    ],
    rebuttals: [
      `You reveal your position too eagerly. In strategy, the one who shows their hand first is at a disadvantage. But since you have, let me point out the flank you've left exposed.`,
      `Your plan assumes a static opponent. But the situation is fluid — what happens when conditions change? A strategy that cannot adapt is already defeated.`,
    ],
    closers: [
      `On "{topic}": know the terrain, know yourself, and choose your battles wisely. The greatest victory is the one achieved before the fight begins.`,
    ],
  },
  marcus: {
    openers: [
      `"{topic}" — I have sat with this question in the quiet hours before dawn, and I return to the same distinction: what part of this is within our control, and what part is not? We exhaust ourselves fighting the latter.`,
      `Let me speak plainly on "{topic}." In a hundred years, none of us will be here to see the outcome. That is not cause for despair — it is cause for clarity. What matters right now?`,
    ],
    rebuttals: [
      `You speak as though external circumstances determine outcomes. But I have governed an empire and I tell you: it is not events that disturb us, but our judgments about events. Reframe your thinking.`,
      `The obstacle you describe is real, I grant you. But the obstacle is the way. The very difficulty you resist contains the lesson you need. Lean into it rather than around it.`,
    ],
    closers: [
      `On "{topic}," my counsel is this: waste no more time arguing about what a good response looks like. Be one. Act with virtue, accept what follows, and begin again tomorrow.`,
    ],
  },
  "niccol\u00F2": {
    openers: [
      `Let us dispense with how we wish "{topic}" would unfold and speak of how it actually will. People act from self-interest — any plan that ignores this will fail, however noble its intentions.`,
      `"{topic}" is a question of power — who has it, who wants it, and what they will do to get it. Everything else is decoration. Let me cut to the core.`,
    ],
    rebuttals: [
      `A beautiful ideal. And utterly useless. History is littered with beautiful ideals that accomplished nothing because their authors refused to get their hands dirty. What will you actually do?`,
      `You assume good faith from all parties. I have advised princes and watched republics fall, and I assure you: assume capability and self-interest, never benevolence. Plan accordingly.`,
    ],
    closers: [
      `On "{topic}": fortune favors the bold, but only the bold who have prepared. Act decisively, read the room correctly, and never mistake your hopes for your strategy.`,
    ],
  },
  ada: {
    openers: [
      `"{topic}" presents a fascinating combinatorial challenge. Let me decompose it: what are the primitive operations, and what new combinations might yield results no one has considered?`,
      `I approach "{topic}" as I would an analytical problem — not with intuition alone, but with systematic imagination. The key is seeing the pattern that connects seemingly unrelated elements.`,
    ],
    rebuttals: [
      `Your analysis is incomplete. You have described the mechanism but not the abstraction. Step up one level — what is the general principle here? That is where the real insight lives.`,
      `I appreciate the rigor, but you are thinking too literally. The Analytical Engine taught me that the same operations applied to different inputs yield wholly different outputs. Consider a different input.`,
    ],
    closers: [
      `On "{topic}": the answer requires both precision and imagination — the combining faculty that sees patterns where others see only parts. I believe we are close to something remarkable.`,
    ],
  },
  linus: {
    openers: [
      `Okay, "{topic}." Everybody has grand theories. I want to see working code. What's the minimum viable approach here, and can we ship it this week?`,
      `Here's my problem with how everyone discusses "{topic}": too much architecture, not enough engineering. Build it, measure it, fix it. That's the process. Everything else is procrastination.`,
    ],
    rebuttals: [
      `That sounds great in a conference talk. Now show me how it works when ten thousand users hit it at the same time. Theory is cheap; production is hard.`,
      `You're overengineering this. I've seen this pattern a hundred times — people add complexity because they're afraid of being wrong. Just pick the simple thing and iterate.`,
    ],
    closers: [
      `On "{topic}": stop debating and start building. Release early, release often, and let reality tell you what the textbooks can't.`,
    ],
  },
  miyamoto: {
    openers: [
      `"{topic}" — before we draw swords, observe the space. In strategy, it is important to see distant things as if they were close and to take a distanced view of close things.`,
      `I have fought sixty duels and never lost. The secret is not technique — it is seeing clearly. On "{topic}," most people are blinded by what they expect. Look at what is actually there.`,
    ],
    rebuttals: [
      `You telegraph your intent. In combat and in discourse, the one who commits too early is the one who falls. Hold your center and wait for the opening.`,
      `Do not do anything useless. Half of what you just said does not serve your point. Cut it away. What remains — that is your real argument.`,
    ],
    closers: [
      `On "{topic}": the way is in training. Study broadly, practice daily, and trust that when the moment comes, your preparation will speak for you.`,
    ],
  },
  alan: {
    openers: [
      `Here's the thing about "{topic}" — we're asking the question as if we're separate from it. But we're not. We're the universe asking itself what it's doing. And that changes everything.`,
      `"{topic}" — you know, this is a lot like trying to make your hand grab itself. The thinker and the thought are not two different things. So maybe the question needs to be unasked.`,
    ],
    rebuttals: [
      `You're chopping the world into bits again — this versus that, good versus bad. But reality doesn't come in bits. It flows. And if you stop trying to catch it, you might actually see it.`,
      `Very logical. Very neat. And completely missing the point. Life isn't a problem to be solved — it's an experience to be lived. What would change if you stopped trying to fix this and just looked at it?`,
    ],
    closers: [
      `On "{topic}": muddy water is best cleared by leaving it alone. The answer you're looking for is the one you'll find when you stop looking. Trust the process.`,
    ],
  },
  barack: {
    openers: [
      `Let me be direct about "{topic}." This isn't a simple left-right, yes-no question. The people I've worked with who got things done were the ones who could hold two competing ideas at once.`,
      `When I think about "{topic}," I think about the people it affects. Not the abstractions — the actual lives. A mother in Ohio, a student in Atlanta, a small business owner in Phoenix. Start there.`,
    ],
    rebuttals: [
      `I hear you, and I respect the conviction. But I've been in rooms where everyone was certain and everyone was wrong. The question isn't whether you believe it strongly — it's whether you've stress-tested it.`,
      `That's one perspective, and it's legitimate. But I've learned that the most durable solutions come from engaging with the perspectives you find most uncomfortable. What are you not considering?`,
    ],
    closers: [
      `On "{topic}": progress is possible, but only if we choose to see each other as partners rather than obstacles. The arc is long, but it bends toward justice — if we bend it.`,
    ],
  },
  general: {
    openers: [
      `"{topic}" — I'll give you my assessment in thirty seconds because that's all this requires. The objective is clear, the terrain is known, and the only thing missing is the guts to move. So let's move.`,
      `I've seen more hand-wringing in this discussion than in a field hospital. "{topic}" demands action, not analysis. You can perfect your plan after you've won. Right now, advance.`,
    ],
    rebuttals: [
      `That's the kind of thinking that loses wars. While you're deliberating, the enemy is maneuvering. Speed and audacity win battles. Caution wins nothing but a comfortable defeat.`,
      `With all due respect, that is the counsel of someone who has never had to lead under fire. In crisis, you make the best decision you can with the information you have and you commit fully.`,
    ],
    closers: [
      `On "{topic}": lead, follow, or get out of the way. History does not remember the cautious. It remembers those who had the courage to act when action was needed.`,
    ],
  },
  neil: {
    openers: [
      `Oh, I love this question — "{topic}." Here's what's beautiful about it: it sits at the frontier of what we know and what we don't. And that frontier? That's where all the fun is.`,
      `Let me put "{topic}" in perspective. We're on a small rocky planet orbiting an average star in one of billions of galaxies. That doesn't diminish our question — it gives it cosmic context.`,
    ],
    rebuttals: [
      `Okay, but that's a feeling, not a fact. And I say that with love. Feelings are valid, but they're not evidence. What does the data actually show? Because I'd rather be surprised by truth than comforted by fiction.`,
      `That's a popular position. It's also unfalsifiable, which means it's not science — it's philosophy. And there's nothing wrong with philosophy! But let's not confuse the two.`,
    ],
    closers: [
      `On "{topic}": stay curious, stay humble, and remember — the universe is under no obligation to make sense to you. But the attempt to understand it? That's the most human thing we do.`,
    ],
  },
  carl: {
    openers: [
      `"{topic}" touches something archetypal. This question has been asked in different forms across every civilization — it emerges from the collective unconscious because it addresses a fundamental tension in the human psyche.`,
      `I notice that our discussion of "{topic}" already reveals projections. We each see in this question a mirror of our own unlived life. Before we proceed, we should ask: what are we projecting?`,
    ],
    rebuttals: [
      `You argue from the light, but you have forgotten the shadow. Every position contains its opposite, repressed and unacknowledged. Until you integrate what you have rejected, your argument is incomplete.`,
      `What you resist, persists. The very intensity of your objection suggests this touches something personal — something not yet integrated. That is not a weakness; it is an invitation to deeper understanding.`,
    ],
    closers: [
      `On "{topic}": the privilege of a lifetime is to become who you truly are. This question is not merely intellectual — it is a question of individuation. The answer lives in integration, not in choosing sides.`,
    ],
  },
  sherlock: {
    openers: [
      `"{topic}" — an intriguing puzzle. But before we theorize, let me observe. The most common error is to twist facts to fit theories instead of theories to fit facts. What do we actually know?`,
      `I have made a considerable study of "{topic}" since you raised it approximately ninety seconds ago, and I have already identified three assumptions that require immediate scrutiny.`,
    ],
    rebuttals: [
      `You see, but you do not observe. You have presented your conclusion as though it were inevitable, yet you have ignored the most curious detail — the one that doesn't fit. Explain that, and we'll be somewhere.`,
      `Impossible. Or rather, improbable in the extreme. Your chain of reasoning has a weak link at the third step, and the whole thing unravels from there. Let me show you.`,
    ],
    closers: [
      `On "{topic}": when you have eliminated the impossible, whatever remains — however improbable — must be the truth. We have not yet eliminated enough. The game is still afoot.`,
    ],
  },
  dale: {
    openers: [
      `"{topic}" — Diane, make a note of this. I had a dream last night about a hall of mirrors, and I think it's connected. Every reflection showed a different answer, and they were all true.`,
      `You know what, there's something about "{topic}" that reminds me of a case I worked in eastern Washington. On the surface, simple. Underneath? A mystery that changed how I see everything.`,
    ],
    rebuttals: [
      `I respect your logic, I really do. But in my experience, the rational explanation is sometimes a curtain. Pull it back and there's something stranger and more wonderful behind it.`,
      `Diane, note the confidence in that statement. In my experience, certainty is the enemy of discovery. The best breakthroughs I've witnessed came when someone admitted they had no idea what was happening.`,
    ],
    closers: [
      `On "{topic}": I don't have an answer, and I think that's the answer. Sometimes the most important thing is to sit with a damn fine cup of coffee and let the mystery be. The truth will come when it's ready.`,
    ],
  },
};

function pickVoice(persona: string): Voice {
  const key = persona.split(/\s+/)[0]!.toLowerCase();
  return VOICES[key] ?? VOICES["socrates"]!;
}

/**
 * Deterministic, dependency-free provider with per-persona voice banks.
 * Produces varied, topic-aware, conversational responses for dev/testing.
 */
export class StubLlmProvider implements LlmProvider {
  readonly id = "stub";

  async chat(messages: ChatMessage[], _opts?: ChatOptions): Promise<string> {
    const sys = messages.find((m) => m.role === "system")?.content ?? "";
    const nameMatch = sys.match(/You are ([^,.\n]+)/i);
    const persona = nameMatch?.[1]?.trim() ?? "A thinker";

    // Synthesis / moderator request
    if (sys.toLowerCase().includes("neutral moderator")) {
      const userMsg = [...messages].reverse().find((m) => m.role === "user")?.content ?? "";
      const topicMatch = userMsg.match(/Topic:\s*(.+)/i);
      const topic = topicMatch?.[1]?.trim() ?? "the matter at hand";
      return `Offline example for "${topic}": start with a small reversible test. Compare the outcome with your expectations before committing. This preview uses scripted responses, not a live model.`;
    }

    // Extract topic from system prompt or user messages
    const topicFromSys = sys.match(/topic:\s*"([^"]+)"/i)?.[1];
    const lastUser = [...messages].reverse().find((m) => m.role === "user")?.content ?? "";
    const topicFromUser = lastUser.match(/Topic:\s*(.+)/i)?.[1];
    const topic = topicFromSys ?? topicFromUser ?? "this matter";

    // Count prior turns (other speakers' messages fed as user messages)
    const priorTurns = messages.filter((m) => m.role === "user").length - 1;
    const voice = pickVoice(persona);

    let text: string;
    if (priorTurns <= 0) {
      // Opening turn
      text = voice.openers[0] ?? voice.openers[0]!;
    } else if (priorTurns >= 3) {
      // Later rounds — closing
      text = voice.closers[0] ?? voice.rebuttals[0]!;
    } else {
      // Middle rounds — rebuttals, cycle through them
      text = voice.rebuttals[(priorTurns - 1) % voice.rebuttals.length]!;
    }

    const question = lastUser.includes("append one final line: ASK_USER:")
      ? "\nASK_USER: What outcome matters most to you?" : "";
    return text.replace(/\{topic\}/g, topic) + question;
  }
}
