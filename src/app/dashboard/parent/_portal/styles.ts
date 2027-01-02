// The parent portal's class names, from its stylesheets as one map. A name two sheets share
// (a page laid out in one, dressed in another) gets both classes.
import base from "./parent.module.css";
import pages from "./pages.module.css";
import forms from "./forms.module.css";
import home from "./home.module.css";
import chat from "./chat.module.css";
import guarantee from "./guarantee.module.css";
import wide from "./wide.module.css";
import print from "./print.module.css";

const styles: Record<string, string> = {};
for (const sheet of [base, pages, forms, home, chat, guarantee, wide, print] as Record<
  string,
  string
>[])
  for (const [name, cls] of Object.entries(sheet))
    styles[name] = styles[name] ? `${styles[name]} ${cls}` : cls;

export default styles;
