import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      console.error('No authorization header provided');
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    // Client with user's JWT to verify identity
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError || !user) {
      console.error('Failed to get user:', userError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Admin client with service role key
    const adminClient = createClient(supabaseUrl, supabaseServiceKey);

    // Verify the requester is a super_admin
    const { data: requesterRoles, error: roleError } = await adminClient
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'super_admin')
      .limit(1);

    if (roleError || !requesterRoles || requesterRoles.length === 0) {
      console.error('Requester is not a super_admin:', user.id);
      return new Response(
        JSON.stringify({ error: 'Forbidden - only super admins can manage roles' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { action, target_user_id, role, organization_id } = await req.json();
    console.log(`Role management action: ${action} for user ${target_user_id} by super_admin ${user.id}`);

    if (!action || !target_user_id) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: action and target_user_id' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Prevent self-demotion from super_admin
    if (action === 'remove' && target_user_id === user.id && role === 'super_admin') {
      return new Response(
        JSON.stringify({ error: 'Cannot remove your own super_admin role' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (action === 'add') {
      if (!role) {
        return new Response(
          JSON.stringify({ error: 'Missing required field: role' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Check if role already exists
      const { data: existing } = await adminClient
        .from('user_roles')
        .select('id')
        .eq('user_id', target_user_id)
        .eq('role', role)
        .eq('organization_id', organization_id || null)
        .limit(1);

      if (existing && existing.length > 0) {
        return new Response(
          JSON.stringify({ error: 'User already has this role' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const { error: insertError } = await adminClient
        .from('user_roles')
        .insert({
          user_id: target_user_id,
          role,
          organization_id: organization_id || null,
        });

      if (insertError) {
        console.error('Error adding role:', insertError);
        return new Response(
          JSON.stringify({ error: 'Failed to add role' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      console.log(`Added role ${role} to user ${target_user_id}`);
      return new Response(
        JSON.stringify({ success: true, message: `Role ${role} added successfully` }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );

    } else if (action === 'remove') {
      if (!role) {
        return new Response(
          JSON.stringify({ error: 'Missing required field: role' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const { error: deleteError } = await adminClient
        .from('user_roles')
        .delete()
        .eq('user_id', target_user_id)
        .eq('role', role);

      if (deleteError) {
        console.error('Error removing role:', deleteError);
        return new Response(
          JSON.stringify({ error: 'Failed to remove role' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      console.log(`Removed role ${role} from user ${target_user_id}`);
      return new Response(
        JSON.stringify({ success: true, message: `Role ${role} removed successfully` }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );

    } else if (action === 'list') {
      // List all users with roles (for admin panel)
      const { data: allRoles, error: listError } = await adminClient
        .from('user_roles')
        .select(`
          id,
          user_id,
          role,
          organization_id,
          created_at
        `)
        .order('created_at', { ascending: false });

      if (listError) {
        console.error('Error listing roles:', listError);
        return new Response(
          JSON.stringify({ error: 'Failed to list roles' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Get user profiles for the users
      const userIds = [...new Set(allRoles?.map(r => r.user_id) || [])];
      const { data: profiles } = await adminClient
        .from('profiles')
        .select('id, full_name')
        .in('id', userIds);

      // Get user emails from auth
      const usersWithEmails: { id: string; email: string }[] = [];
      for (const userId of userIds) {
        const { data: authUser } = await adminClient.auth.admin.getUserById(userId);
        if (authUser?.user) {
          usersWithEmails.push({
            id: userId,
            email: authUser.user.email || '',
          });
        }
      }

      // Merge data
      const rolesWithUsers = allRoles?.map(role => ({
        ...role,
        user_name: profiles?.find(p => p.id === role.user_id)?.full_name || 'Unknown',
        user_email: usersWithEmails.find(u => u.id === role.user_id)?.email || 'Unknown',
      }));

      return new Response(
        JSON.stringify({ success: true, roles: rolesWithUsers }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ error: 'Invalid action. Use: add, remove, or list' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Unexpected error in manage-roles:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
