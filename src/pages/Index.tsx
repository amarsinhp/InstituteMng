import { HeroSection } from '@/components/landing/HeroSection';
import { Header } from '@/components/layout/Header';

const Index = () => {
  return (
    <div className="min-h-screen bg-background">
      <Header title="InstuCRM" />
      <main>
        <HeroSection />
      </main>
    </div>
  );
};

export default Index;
