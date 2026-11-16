/**
 * hobbies.js
 *
 * Data for the Hobbies page. Each hobby renders as its own section: a
 * title, a short description, then a FeatureGrid of labelled images (same
 * item shape CaptionGrid documents, plus the fields below).
 *
 * FeatureGrid fields:
 *   scale      (on one image) marks it as the section's large main image,
 *              shown at its natural aspect ratio on the left. The value is
 *              roughly how many times larger (linear size) it should be
 *              than a typical small tile. If no image has one, the first
 *              image is the main image with scale 2.
 *   ratio      (on the main image, optional) its width/height, to skip
 *              measuring it on load (avoids a small reflow).
 *   tileRatio  (on the hobby, optional) preferred width/height of the small
 *              tiles. By default each row of tiles is shaped to fit its own
 *              images; the grid bends shapes as needed to pack with no gaps.
 *
 * Small tiles are laid out in rows; tiles in a row share a size, but rows
 * may differ (kept roughly alike). An image with maximumCutoffRatio may be
 * moved out of data order into a row whose shape suits it, so it shows as
 * little black bar as possible.
 *
 * description  rendered with RichText: '\n' starts a new paragraph, a line
 *              starting with '- ' is a bullet, and **text** is bold.
 */

const placeholder = (caption) => ({ type: 'photo', caption, placeholder: true })

const hobbies = [
  {
    id: 'cars',
    title: 'Cars',
    images: [
      {
        thumb: '/assets/images/hobbies/vintage_car_photoshoot1_thumb.jpg',
        src: '/assets/images/hobbies/vintage_car_photoshoot1.jpg',
      },
      {
        thumb: '/assets/images/hobbies/vintage_car_photoshoot2_thumb.jpg',
        src: '/assets/images/hobbies/vintage_car_photoshoot2.jpg',
      },
      {
        caption: 'My 1985 Pontiac Fiero',
        thumb: '/assets/images/hobbies/vintage_car_thumb.jpg',
        src: '/assets/images/hobbies/vintage_car.jpg',
        scale: 1.5,
        ratio: 3 / 4,
        yMove: 0.2,
      },
      {
        caption: 'Fixing Shock Tower',
        thumb: '/assets/images/hobbies/shock_tower_repair_thumb.jpg',
        src: '/assets/images/hobbies/shock_tower_repair.jpg',
      },
      {
        caption: 'Fixing Exhaust',
        thumb: '/assets/images/hobbies/exhaust_fix_thumb.jpg',
        src: '/assets/images/hobbies/exhaust_fix.jpg',
      },
    ],
    description:
      'I am quite passionate about cars, but I hate spending money, ' +
      'so I try to fix them myself whenever possible: \n' +
      '- I oil sprayed the 1985 fiero to lengthen its lifespan\n' +
      '- I rewelded the shock towers on my parent\'s beater car ' +
      'because it had fully rusted through and was bending a lot on every bump in the road\n' +
      '- I did a janky fix to an exhaust with many random parts I found at Canadian Tire, ' +
      'some C-clamps and some sheet metal as exhaust shielding\n' +
      'I also recently bought a 1985 fiero because it looks cool, ' +
      'and because old cars are actually repairable, unlike modern cars.',
  },
  // {
  //   id: 'disk-sport', 
  //   title: 'Ultimate Frizbee + Disk Golf', 
  //   images: [
  //     placeholder(''),
  //     placeholder(''),
  //     placeholder(''),
  //   ], 
  //   description: '', 
  // }, 
  {
    id: 'gingerbread',
    title: 'Gingerbread',
    images: [
      {
        type: 'video',
        caption: 'Rotating Christmas Pyramid - 2025',
        src: '/assets/videos/hobbies/gingerbread.mp4',
        scale: 1.5,
        ratio: 9 / 16,
        maximumCutoffRatio: 0.2, 
      },
      {
        caption: 'Eiffel Tower - 2024',
        thumb: '/assets/images/hobbies/gingerbread_eiffel_thumb.jpg',
        src: '/assets/images/hobbies/gingerbread_eiffel.jpg',
        maximumCutoffRatio: 0.2, 
        yMove: -0.1, 
      },
      {
        caption: 'Airport - 2023',
        thumb: '/assets/images/hobbies/gingerbread_airport_thumb.jpg',
        src: '/assets/images/hobbies/gingerbread_airport.jpg',
      },
      {
        caption: 'Dr. Seuss Style Tree House - 2022',
        thumb: '/assets/images/hobbies/gingerbread_suess_thumb.jpg',
        src: '/assets/images/hobbies/gingerbread_suess.jpg',
        yMove: 0.2, 
      }, 
    ],
    description:
      'Every year for Christmas, my siblings and I try to make an extravagant gingerbread house. ' +
      'Each year we try to one-up the design from last year. ' +
      'We introduced moving elements for the first time last year; it\'s going to be hard to beat that this year.',
  },
  {
    id: 'outdoors',
    title: 'Outdoors',
    images: [
      {
        // caption: 'Stargazing',
        thumb: '/assets/images/hobbies/telescope_thumb.jpg',
        src: '/assets/images/hobbies/telescope.jpg',
        scale: 1,
        ratio: 4 / 3,
      },
      {
        // caption: 'Gunwale Bobbing',
        thumb: '/assets/images/hobbies/gunwale_bobbing_thumb.jpg',
        src: '/assets/images/hobbies/gunwale_bobbing.jpg',
      },
      {
        // caption: 'All Terrain Biking',
        thumb: '/assets/images/hobbies/all_terrain_biking_thumb.jpg',
        src: '/assets/images/hobbies/all_terrain_biking.jpg',
      },
      {
        // caption: 'Cross Country Skiing',
        thumb: '/assets/images/hobbies/skiing_thumb.jpg',
        src: '/assets/images/hobbies/skiing.jpg',
      },
      {
        // caption: 'Ice Fields',
        thumb: '/assets/images/hobbies/ice_thumb.jpg',
        src: '/assets/images/hobbies/ice.jpg',
      },
      {
        // caption: 'Snow Diving',
        thumb: '/assets/images/hobbies/snow_thumb.jpg',
        src: '/assets/images/hobbies/snow.jpg',
      },
      {
        // caption: 'Sunset',
        thumb: '/assets/images/hobbies/sunset_thumb.jpg',
        src: '/assets/images/hobbies/sunset.jpg',
      },
    ],
    description:
      'I like to be outdoors, rain, sun, or snow.\n' +
      'My favourite outdoor activities include:\n' + 
      '- **Sports:** Frizbee, Disk Golf, Downhill Skiing, Cross Country Skiing, Spikeball, Volleyball, Skating, Biking\n' +
      '- **Wilderness:** Camping, Canoeing, Hiking\n' + 
      '- **Nature:** Sunsets, Animals, Stars', 
  },
]

export default hobbies
