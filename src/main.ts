import { ROUTES } from './config/constants';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/main.css';
import './styles/landing.css';
import './styles/rail.css';
import './styles/dialog.css';
import './styles/ar.css';
import { renderArPage } from './ui/ar-page';
import { renderCredits } from './ui/credits';
import { renderGallery } from './ui/gallery';
import { renderLanding } from './ui/landing';
import { startRouter } from './ui/router';

const root = document.getElementById('app');
if (!root) throw new Error('Elemen #app tidak ditemukan di index.html');

startRouter(root, {
  [ROUTES.landing]: renderLanding,
  [ROUTES.gallery]: renderGallery,
  [ROUTES.ar]: renderArPage,
  [ROUTES.credits]: renderCredits,
});
