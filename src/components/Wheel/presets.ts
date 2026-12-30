import { Choice } from './types';
import { generateId } from '../../utils/id';
import { getColorForIndex } from '../../constants/colors';

export const PARTY_DESCRIPTIONS: Record<string, string> = {
  'Hot Seat':          'Answer every question the group fires at you for one minute. No skipping!',
  'Truth or Lie':      'Tell a short story about yourself. The group votes: true or made up?',
  'Rapid Fire':        'Answer 10 quick this-or-that questions in under 30 seconds.',
  'Most Likely':       'Ask "Who here is most likely to…?" and everyone points at someone on 3.',
  'Never Ever':        'Say something you have never done. Everyone who has done it owns up.',
  'Charades':          'Act out a movie the group picks. No talking, one minute on the clock.',
  'Copycat':           'Imitate someone in this room until the group guesses who it is.',
  'Hum It':            'Hum a song, no words. Whoever guesses it first spins next.',
  'Antakshari':        'Sing a line of a song. The next person sings one starting with its last letter.',
  'Emoji Movie':       'Text the group a movie in emojis only. They get one minute to guess it.',
  'Accent Mode':       'Talk in an accent the group picks until your next turn.',
  'Say It Fast':       'Say a tongue twister the group picks, three times fast.',
  'Pitch It':          'Sell any object in the room to the group in 30 seconds, Shark Tank style.',
  'Story Chain':       'Start a story with one line. Everyone adds a line, going round once.',
  'Word Ban':          'You can\'t say "yes" or "no" until your next turn. Slip up and you spin again.',
};

/** The defaults before Dec 2026. A wheel still exactly on these gets the new set. */
const OLD_DEFAULT_LABELS = [
  'Truth Bomb', 'Dare Time', 'Sing It Out', 'Would You Rather?', 'Photo Challenge', 'Secret Reveal', 'Act It Out',
  'Lucky You!', 'Dance Move', 'Compliment Round', 'Bitching Round', 'Impression Guess', 'Dare Swap', 'Phone Hand Over', 'TED Talk',
];

/** True when the saved wheel is the old default list, untouched (same names, any order). */
export const isOldDefaultWheel = (choices: Choice[]) =>
  Array.isArray(choices) && choices.length === OLD_DEFAULT_LABELS.length &&
  [...choices.map((c) => c?.label)].sort().join('|') === [...OLD_DEFAULT_LABELS].sort().join('|');

export const DEFAULT_PARTY_CHOICES: Choice[] = Object.entries(PARTY_DESCRIPTIONS).map(
  ([label, description], i) => ({
    id: generateId(),
    label,
    description,
    color: getColorForIndex(i),
  })
);
