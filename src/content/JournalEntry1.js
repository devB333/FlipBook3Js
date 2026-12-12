// src/content/WritingPage.js
import { Image } from '../ui/Image.js';
import { Button } from '../ui/Button.js';
import { chapter, column, heading, body, openLink, CONTENT_WIDTH } from './common.js';


export function buildJEntryLeft(root) {
  const col = chapter(root, 'Thinking Through Transformation', 'Entry #1'); // kicker, big title, rule
  col.add(body(`How can we begin to undo colonialism? I believe the greatest tool of colonial intent is its 
    ability to take root. That is to permeate and maintain cultural roots in 
    both the lives of the oppressor and oppressed. One could largely argue that the current cultural 
    hegemony of the Americas is one of occupation. The presiding powers are not native, they were not offered the land 
    or its resources but rather the land inhabited now is staled red with the bitter fruits of conquest. This is the land 
    which was stolen and forcefully taken. Our nation was not bestowed upon us. We carted and cut out the stale earth for 
    all its conquest, and what became but the loud speaker horn, further rose blossom bloom. How do we come back from this? 
    If this earth and each is ours from where it has become. And we take and catalog their stories for our people to learn 
    from. To make better from the blood and all its little promises.  It is no coincidence that Indigenous cultures were 
    systematically eradicated throughout the 19th and 20th century.`.replace(/\s*\n\s*/g, ' '), {align: 'center'}));
}

export function buildJEntryRight(root) {
  const col = chapter(root, "Poem I wrote", "Black Diamond");
  col.add(body(`Under the ribs they carve it out and hold it high up, 
    still beating with steam. Its chambers panic, the atrium fluttering against their soot palms. 
    By the tons they tamp it into carts, hoist it to the breaker, and then feed the mass to the crushers. 
    Next, dry sorting and sifting. The mill boys tuck their bodies tight to the conveyor and nimble through the mess, 
    picking with their little fingers at bits of brittle flesh and slate. From the ventricles, they find chestnuts, barley 
    culm and buckwheat. Every boy is paid a dollar for the day. Then what’s left is carded along to the loading bay, where 
    rail cars fill with fossil fires from the sun. 
`.replace(/\s*\n\s*/g, ' '), {align: 'center'}));
}

export function buildJEntryLeft1(root)
{
    const col = chapter(root, "", "Question on Quijano");
    col.add(body(`
        On page 193 of Quijano's New Anticapitalist Imaginary
        he mentions the Soviet Union and its final implosion. 
        I then began to wonder Quijano's opinion regarding the CCCP
        and where it stands within the context of socialist ideology. I always
        find it particularly intriguing how the soviet union is conflated and parsed
        through the lense of contemporary socialist/marxist movements. For its many many
        flaws the CCCP remains the longest standing socialist experiment. However, Quijano claims 
        shares a sentiment which I largely agree with in two fronts.`.replace(/\s*\n\s*/g, "") + `\n\n` +
        `1.) The Soviet Union remained a major proponent of Western Imperialism and
        became increasingly under bureaucratic despotism.`.replace(/\s*\n\s*/g, "") + `\n\n` +
        `2.) Concentrating ownership of the means of production within the state resulted in 
        an alienation of democratic power from the people. This ultimately proved unconducive to the democratic
        relations needed to maintain individual's daily lives.`.replace(/\s*\n\s*/g, "")), {});
}
