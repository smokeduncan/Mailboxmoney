import { Cta } from "./Cta";
import { DashboardPreview } from "./DashboardPreview";
import { Features } from "./Features";
import { Footer } from "./Footer";
import { Hero } from "./Hero";
import { HowItWorks } from "./HowItWorks";
import { Intro } from "./Intro";
import { Nav } from "./Nav";
import { PlatformMenu } from "./PlatformMenu";
import { Testimonials } from "./Testimonials";

export function MarketingPage() {
  return (
    <>
      <Nav />
      <Hero />
      <PlatformMenu />
      <Intro />
      <HowItWorks />
      <Features />
      <DashboardPreview />
      <Testimonials />
      <Cta />
      <Footer />
    </>
  );
}
