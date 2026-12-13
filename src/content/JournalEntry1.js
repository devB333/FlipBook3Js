// src/content/WritingPage.js
import { COLORS, FONTS } from '../ui/theme.js';
import navImage from "../assets/Img/Nav.jpg";
import { Image } from '../ui/Image.js';
import { Button } from '../ui/Button.js';
import { Container, Divider } from '../ui/Container.js';
import {  chapter, column, kicker, heading, body, note, CONTENT_WIDTH, CONTENT_BOTTOM, MARGIN_X  } from './common.js';
import { CANVAS_WIDTH, CANVAS_HEIGHT } from '../book/config.js';
import { ScrollContainer } from '../ui/ScrollContainer.js';
import { Text } from '../ui/Text.js';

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

export function buildJEntryRight3(root)
{
  const points = [
    `1.) No other time in human history has something other than a human being has generated a complex proof.
    In a way, the information we are viewing is not entirely human. This means a lot in terms of the actual efficacy
    of a proof. Maybe not with the Stokes equation but in terms of other proofs more complex proofs, can one human even understand them?
    What does it mean?`.replace(/\s*\n\s*/g,""),
    `2.) So much of human knowldge and learning is based upon trial and error. Even the way nerual networks are trained (learn) is based on trial and error (rather just done at a much
    much larger scale than humans). Until now this meant that every proof produced by humanity was already in the realm of human understanding. I think this is starting to slip. It may take
    decades for mathematicians to truly understand the Stokes proof. We have the awnser but not the reasosn. It's sort of like an inversion of that saying "Missing the forest for the trees". Instead now,
    we're starting to miss the trees for the forest. If this even matters, time will tell.`.replace(/\s*\n\s*/g," "),
    `3.) A lot of people make the claim that AI is just a more complex auto-complete. I think this was true to some extent up until the 2020s and the vast implemntation of transformer
    model nerual networks. It is not that these new LLMs are doing something fundamentally differnt then previous MLPs or other contextual networks. Rather, it is that the scale and complexity
    of processing has exponentially increased. This means that as raw hardware has grown so too have the models.`.replace(/\s*\n\s*/g," "),
    `4.) I want to make the claim that we have very little understanding of how actual thoughts manifest in our minds. We understand the relationship each neron shares with another,
    but seemingly as this biological network grows thoughts originate. It could be entierly possible that humans also learn from predictive reasoning. The model of intelligence could
    be largley based off of prediction. I mean to say that in much the same way LLMs predict the next token, our own minds could always be working to predict the next word or state.`.replace(/\s*\n\s*/g,""),
    `5.) I want to make two points from four. First I want to reject the idea that the human mind is a special instrument. Even if it is, and there is something inherent about our form
    of intelligence, that has never meant it is the hegelian product. Humanity has undergone several major revolutions each resulting in a drastic reshaping of our world model. First
    Copernicus proved heliocentrism. Earth was not the center of the universe. Second the industrial revolution proved that raw human productivity was not the apex. I do not think
    it is unreasonable then to make the claim that human intelligence may one day become drastically altered as a result of innovation.`.replace(/\s*\n\s*/g," "),
    `6.) The second point is that the argument of intelligence is mostly misplaced. Even in the descartian of "I think therefore I am". To us on an indivdual level this may be true, but
    there is no way to ultimately prove we exist in any capacity. Our minds are as malleable as our bodies. It is clear there is no definitive intelligence. I think we should stop
    looking for the mirror in the mind of these nerual networks and instead attempt to catalogue their behavior in a non-human depection. I understand this is implictly paradoxical
    but I belive it is an important distinction to make. AI is not human, it still may exhibit intelligence. Humans may not hold unique intelligence, but to us that should not matter.`.replace(/\s*\n\s*/g,"")
  ];
  const col = column(root);
  const top = col.y + col.height + 10;

  const scroll = new ScrollContainer({ x: MARGIN_X, y: top, width: CONTENT_WIDTH, height: 550, gap: 34, padding: 8, layout: 'column'});

  for(const line of points)
  {
    const row = new Container({layout: 'row', gap: 26});
    console.log("w");
    row.add(new Text({text: line, size: 30, family: FONTS.sans, color: COLORS.accentDark, width: scroll.width - 50}));
    scroll.content.add(row);
  }
 

  col.add(body(`
    I think this poses a number of problems and several benefits as well.`.replace(/\s*\n\s*/g, "") + `\n` +`
    `));

    col.add(kicker("I want to outline these points below:", {underline:true, size: 30}));

    col.add(scroll);

    col.add(new Text({ text:`
      Long story short, I think this is one of the most intresting problems of the century so far.
      `, size: 50, align: "center"}));
}

export function buildHowPage (root)
{
  const col = column(root)
  
  for (let i = 0; i < 7; i++)
  {
    const scroll = new ScrollContainer({ x: MARGIN_X, y: top, width:  (Math.random() * (CONTENT_WIDTH-250) + 250), height: 150, gap: 30, padding: 2, layout: 'column', marginLeft: (Math.random() * 350 - 100) + 100, marginRight: (Math.random() * 100) + 50});
    let strAdd = "?"
    for(let i = 0; i < 20; i++)
    {
      
      scroll.content.add(new Text({text: "How did I get here How did I get here How did I get here How did I get here How did I get here How did I get here How did I get here How did I get here How did I get here" + strAdd, align: "center", size: (Math.random() * 20) + 20}))
      strAdd += "?";
    }
    col.add(scroll);
  }
}
