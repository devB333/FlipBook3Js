// src/content/WritingPage.js
import { COLORS, FONTS } from '../ui/theme.js';
import navImage from "../assets/Img/Nav.jpg";
import { Image } from '../ui/Image.js';
import { Button } from '../ui/Button.js';
import { Container, Divider } from '../ui/Container.js';
import {  chapter, column, kicker, heading, body, note, CONTENT_WIDTH, CONTENT_BOTTOM, MARGIN_X  } from './common.js';
import { CANVAS_WIDTH, CANVAS_HEIGHT } from '../book/config.js';

function centerImg(imgWidth)
{
  return (CANVAS_WIDTH - imgWidth) /2;
}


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

export function buildJEntryRight1(root)
{
  const col = chapter(root, "", "Navier–Stokes");
  col.add(body(`
    on September 8, 2026, OpenAI announced a 
    solution to the Navier-Stokes Millennium Prize Problem.
    The last of these problems to be solved was in 2003 by Russian 
    mathematician Grigori Perlman. This problem solved in 2026 
    was done by a swarm of more than 10,000 AI Agents working autonomously.
    This is one of the most important open questions in all of mathmaticis. 
     Bascially the Navier-Stokes equations are a set of nonlinear paritial differential equatioons
     that describe how viscous fluids move (air, water, etc.). In a simple way they apply Newton's Second law
     (F=ma) to each moving fluid particle in effort to predict the movement of the whole fluid`.replace(/\s*\n\s*/g,"") + `\n` + `
      The main question regarding these equations are whether or not they are accurate and is there an instance in which
      the equations essentially "blow up". Open-AI found that the equations are not entierly accurate and do essintally blow up.
      This proves something that has already generally been known: that Newton's Laws are not complete descriptions of the natural world
      but rather they are very good approximations of it.`.replace(/\s*\n\s*/g,"") + `\n` + `
    `),{});
}

export function buildJEntryLeft2(root)
{
  const col = column(root);
  col.add(body(`
      However, the larger point here is that a group of agents has solved a Millennium Prize Problem. 
      There is so much to be said about the prexisting research on the problem done by humans, and how that data was almost
      surely fed into the model given that those reasearches were using Chat-GPT as a tool for research. There was a huge blow out over that fact so much so that 
      OpenAI even turned down the million dollar cash prize. But the point still stands that AI is now capable of deriving complex proofs that even humans cannot solve.    
    `),{});
  col.add(new Divider({ ornament: true }));
  const col2 = root.add(new Container({ layout: 'column', align: 'center', x: centerImg(CONTENT_WIDTH/2), y: (CANVAS_HEIGHT - 750), width: CONTENT_WIDTH / 2, gap: 0}));
  col2.add(kicker("Navier-Stokes Visual", {marginTop: 90, marginRight: 50, underline: true}));
  col2.add(new Image({ width: CONTENT_WIDTH/2, height: 675, src: navImage, fit: 'contain', marginTop: -105}));
}
