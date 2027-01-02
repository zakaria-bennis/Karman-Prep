// The marketing site's styles, all scoped under .ks so none of them reach the student app. Loaded only by
// the (site) layout. Nothing outside (site) may import this file: a root-level file such as
// src/app/not-found.tsx is loaded by every route, and would carry these styles into the student app.
// The one exception: the plan cards' three sheets (plan-colors.css, plan-cards.css and plan-world.css in components/site/deal).
// The site loads them here, in their place among the others; the "Every plan" slide-over (EveryPlan.tsx)
// loads them on their own in the portal, so every rule in them is written for the site's .ks and for the
// portal's .kp-plans alike, and the site's colors the cards use are kept there once for both.
import "./styles/film.css";
import "./styles/phone.css";
import "./styles/devices.css";
import "./styles/kit.css";
import "./styles/screens.css";
import "./styles/home.css";
import "./styles/painted.css";
import "./styles/ways.css";
import "./styles/ways-more.css";
import "./styles/ways-motion.css";
import "./styles/tutor-moon.css";
import "./styles/foot.css";
import "./styles/edge.css";
import "./styles/program.css";
import "./styles/audience.css";
import "./styles/program-page.css";
import "./styles/program-phone.css";
import "./styles/schools.css";
import "./styles/school-call.css";
import "./styles/partner-map.css";
import "./styles/company.css";
import "./styles/gallery.css";
import "./styles/way.css";
import "./styles/about-who.css";
import "./styles/teach.css";
import "./styles/contact.css";
import "./styles/contact-room.css";
import "./styles/deal.css";
import "./styles/guarantee.css";
import "./styles/guarantee-walk.css";
import "./styles/free-test.css";
import "./styles/search.css";
import "./styles/reserve.css";
import "./styles/pay.css";
import "./styles/pay-trial.css";
import "./styles/pick.css";
import "@/components/site/deal/plan-colors.css";
import "@/components/site/deal/plan-cards.css";
import "@/components/site/deal/plan-world.css";
import "./styles/pricing.css";
import "./styles/private.css";
import "./styles/inner.css";
import "./styles/photos.css";
import "./styles/alive.css";
import "./styles/site.css";
import "./styles/relit.css";
import "./styles/legal.css";
import "./styles/more-phone.css";
import "./styles/polish.css";
import "./styles/home-phone.css";
import "./styles/shell-phone.css";
import "./styles/home-wide.css";
import "./styles/shell-wide.css";
