export interface Credit {
  readonly name: string;
  readonly use: string;
  readonly license?: string;
  readonly url: string;
}

export const CREDITS: readonly Credit[] = [
  {
    name: 'Sun oleh SebastianSosnowski',
    use: 'Model 3D Matahari (Sketchfab)',
    license: 'CC BY 4.0',
    url: 'https://sketchfab.com/3d-models/sun-9ef1c68fbb944147bcfcc891d3912645',
  },
  {
    name: 'Earth oleh kongle',
    use: 'Model 3D Bumi (Sketchfab)',
    license: 'CC BY-SA 4.0',
    url: 'https://sketchfab.com/3d-models/earth-63d902b12fd14868b4dc2f19dc21d7c2',
  },
  {
    name: 'Mars oleh JanesBT',
    use: 'Model 3D Mars (Sketchfab)',
    license: 'CC BY 4.0',
    url: 'https://sketchfab.com/3d-models/mars-6f9ebc64e6c74068a8412a7dd74dfb96',
  },
  {
    name: 'Saturno v1.1 oleh uperesito',
    use: 'Model 3D Saturnus (Sketchfab)',
    license: 'CC BY 4.0',
    url: 'https://sketchfab.com/3d-models/saturno-v11-5d546029721640a9ac332fb68b959e49',
  },
  {
    name: 'Jupiter oleh murilo.kleine',
    use: 'Model 3D Jupiter (Sketchfab)',
    license: 'CC BY 4.0',
    url: 'https://sketchfab.com/3d-models/jupiter-free-downloadable-model-61671f29ca0a4fa39dc9653290282418',
  },
  {
    name: 'Mercury oleh kongle',
    use: 'Model 3D Merkurius (Sketchfab)',
    license: 'CC BY-SA 4.0',
    url: 'https://sketchfab.com/3d-models/mercury-natural-color-bc882b60ec1f4050a1771a54bdb066b1',
  },
  {
    name: 'Venus oleh kongle',
    use: 'Model 3D Venus (Sketchfab)',
    license: 'CC BY-SA 4.0',
    url: 'https://sketchfab.com/3d-models/venus-b306aaadbf2b4fcea1afa2db5ed75b4f',
  },
  {
    name: 'The Moon oleh kongle',
    use: 'Model 3D Bulan (Sketchfab)',
    license: 'CC BY-SA 4.0',
    url: 'https://sketchfab.com/3d-models/the-moon-ea4309a5a78f4297a768df4ac7a3f8f3',
  },
  {
    name: 'Uranus oleh kongle',
    use: 'Model 3D Uranus (Sketchfab)',
    license: 'CC BY 4.0',
    url: 'https://sketchfab.com/3d-models/uranus-b488282fa28344009fa8c8cdb3384456',
  },
  {
    name: 'Neptune oleh kongle',
    use: 'Model 3D Neptunus (Sketchfab)',
    license: 'CC BY-SA 4.0',
    url: 'https://sketchfab.com/3d-models/neptune-8c6dc96f47ab4d798a1cb2d827da3fbe',
  },
  {
    name: 'Pluto oleh kongle',
    use: 'Model 3D Pluto (Sketchfab)',
    license: 'CC BY-SA 4.0',
    url: 'https://sketchfab.com/3d-models/pluto-0840325e536d47bdb6ed4b867d55b5c1',
  },
  {
    name: 'NASA 3D Resources',
    use: 'Model 3D ISS dan roket Explorer Jupiter-C',
    url: 'https://science.nasa.gov/3d-resources/',
  },
  {
    name: 'MindAR.js',
    use: 'Image tracking kartu',
    url: 'https://hiukim.github.io/mind-ar-js-doc/',
  },
  {
    name: 'Plus Jakarta Sans oleh The Plus Jakarta Sans Project Authors',
    use: 'Font antarmuka (dilayani dari domain sendiri)',
    license: 'SIL OFL 1.1',
    url: 'https://github.com/tokotype/PlusJakartaSans',
  },
  {
    name: 'Three.js',
    use: 'Render objek 3D',
    url: 'https://threejs.org/',
  },
];
