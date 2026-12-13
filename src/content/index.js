// Which content goes on which side of which sheet.
//
// Sheet k carries its front on the right-hand page of spread k and its back
// on the left-hand page of spread k + 1.

import { SITE } from './site.js';
import { buildHome } from './HomePage.js';
import { buildAboutLeft, buildAboutRight } from './AboutPage.js';
import { buildProjectsLeft, buildProjectsRight } from './ProjectsPage.js';
import { buildVinyl } from './VinylPage.js';
import { buildContact, buildColophon, buildEnd } from './ContactPage.js';
import {buildJEntryLeft as buildJ1, buildJEntryRight as buildJ2, buildJEntryLeft1 as buildJ3,
  buildJEntryRight1 as buildJEntryRight1, buildJEntryLeft2 as buildJ4,
  buildJEntryRight3 as buildJ5,
  buildHowPage as buildHow
} from './JournalEntry1.js'
import { buildHeart } from './HeartPage.js';

export const SHEET_COUNT = 6;

/** Stamped on the front cover. */
export const COVER = { title: SITE.name, subtitle: SITE.volume.split('·').pop().trim() };

/** Fill every page surface. `nav` turns pages from code (BookController). */
export function buildContent(book, nav) {
  const [s0, s1, s2, s3, s4, s5] = book.pages;
  document.title = SITE.name;

  /*
  buildHome(s0.front.root, nav);
  buildAboutLeft(s0.back.root);
  buildAboutRight(s1.front.root);
  buildProjectsLeft(s1.back.root);
  buildProjectsRight(s2.front.root);
  buildVinyl(s2.back.root, s3.front.root);
  buildContact(s3.back.root);
  buildColophon(s4.front.root, nav);
  buildEnd(s4.back.root, nav);
  buildJ1(s5.front.root);
  buildJ2(s5.back.root);
  */
  buildJ1(s0.front.root);
  buildJ2(s0.back.root);
  buildHeart(s1.front.root); // spread 1, right
  buildJ3(s1.back.root);
  buildJEntryRight1(s2.front.root);
  buildJ4(s2.back.root);
  buildJ5(s3.front.root);
  buildHow(s3.back.root);
  buildHow(s4.front.root);




  // The title page and the last page carry no folio.
  s0.front.pageNumber = null;
  s1.front.pageNumber = null; // the heart plate
  s1.setUnlit('front'); // black stays black: the room's light does not fall on it
  s4.back.pageNumber = null;
}
