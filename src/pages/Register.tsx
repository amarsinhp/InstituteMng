import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Header } from '@/components/layout/Header';
import { OrganizationForm } from '@/components/forms/OrganizationForm';

const Register = () => {
  const navigate = useNavigate();

  const handleSuccess = (orgId: string) => {
    // Navigate to auth page to create account
    navigate('/auth?register=true&org=' + orgId);
  };

  return (
    <div className="min-h-screen bg-background">
      <Header title="Register" />
      
      <main className="container max-w-2xl mx-auto px-4 py-8 pb-24">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Link to="/">
            <Button variant="ghost" size="sm" className="mb-6">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Home
            </Button>
          </Link>

          <div className="space-y-2 mb-8">
            <h1 className="text-3xl font-bold gradient-text">Register Your Institute</h1>
            <p className="text-muted-foreground">
              Fill in the details below to get started with InstuCRM
            </p>
          </div>

          <div className="glass rounded-2xl p-6 md:p-8">
            <OrganizationForm onSuccess={handleSuccess} />
          </div>
        </motion.div>
      </main>
    </div>
  );
};

export default Register;
