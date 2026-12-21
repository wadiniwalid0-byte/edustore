# Mise en service d’EduStore

La carte Make relie le client au projet Supabase. Elle n’installe pas le schéma ni la fonction Edge personnalisée. Ne placez jamais la clé `service_role` dans une variable `VITE_*`, dans le navigateur ou dans Git.

1. Dans Supabase → **SQL Editor**, exécutez `supabase/migrations/20270101000000_edustore.sql` une fois sur un projet sans tables EduStore existantes. La migration crée les tables, la fonction de journalisation, le bucket privé `documents` et les politiques RLS. Si des tables de même nom existent déjà, adaptez la migration avant de l’appliquer.
2. Dans **Authentication → Providers / Sign In**, activez Email et désactivez **Allow new users to sign up**. La création de comptes depuis le tableau de bord ou via la fonction Edge reste possible.
3. Déployez la fonction avec la CLI Supabase depuis la racine du dépôt :

   ```sh
   supabase login
   supabase functions deploy create-student-user --project-ref VOTRE_PROJECT_REF --no-verify-jwt
   ```

   La fonction vérifie elle-même le jeton auprès de Supabase Auth, puis le rôle et le statut de l’appelant dans `profiles` avant chaque opération. `--no-verify-jwt` évite le contrôle JWT historique de la passerelle pour les projets utilisant de nouvelles clés de signature. La clé de service est fournie par Supabase au runtime de la fonction.
4. Dans **Authentication → Users**, ajoutez et confirmez manuellement le premier administrateur. Puis, dans **SQL Editor**, renseignez son UUID dans la requête suivante, sans mettre son mot de passe dans le SQL :

   ```sql
   insert into public.profiles (id, full_name, email, role, is_active)
   select id, 'Administration EduStore', email, 'admin', true
   from auth.users where id = 'UUID_DE_L_ADMINISTRATEUR';
   ```

5. Ouvrez l’aperçu, connectez-vous avec ce compte, puis ajoutez une matière, un fichier et un étudiant fictif. Vérifiez avec le compte étudiant : aperçu et téléchargement, compteur, favoris après actualisation, impossibilité d’accéder à un document masqué et refus d’accès après suspension.

L’application utilise la connexion Make ou, hors Make, la paire `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` (clé publique/anon uniquement). Sans ces paramètres ni fichier de connexion Make, elle utilise le mode démo. Les fichiers sont téléchargés avec la session Auth, sans URL publique. Le compteur mesure les demandes enregistrées par l’application, pas les transferts Storage directs ou la fin effective de l’écriture du fichier sur l’appareil.
