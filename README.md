# BarberShop DZ — Gestion de Salon de Coiffure (Algérie / DZD)

Application web moderne, bilingue (**Français / العربية avec support RTL complet**) et sécurisée pour la gestion d'un salon de coiffure pour hommes en Algérie.

## Fonctionnalités

- **Rôle Gérant (`gerant`)** :
  - **Tableau de bord financier** : Recettes totales, commissions coiffeurs, dépenses et **Marge Nette** (`Recettes − Dépenses − Commissions`) avec filtres Jour / Semaine / Mois / Année et graphiques (évolution des recettes, affluence par heure et par jour).
  - **Gestion des postes & coiffeurs** : Création, modification, activation/désactivation, suppression, et réglage individuel du pourcentage de commission (ex: 50%, 55%, 60%).
  - **Gestion des dépenses** : Suivi des charges fixes et variables (loyer, électricité, produits, lames, café, équipement).
  - **Paramètres du salon** : Nom du salon et catalogue bilingue des prestations en **DZD**.
- **Rôle Coiffeur / Poste (`coiffeur`)** :
  - **Saisie tactile en 2 clics** : Touchez une prestation puis confirmez l'encaissement.
  - **Isolation stricte (RLS)** : Le coiffeur voit uniquement ses propres gains du jour et de la semaine, ainsi que son propre historique.

---

## Guide d'installation étape par étape

### Étape 1 : Configurer Supabase (Base de données & Sécurité RLS)

1. Créez un compte gratuit sur [supabase.com](https://supabase.com) et cliquez sur **New Project**.
2. Une fois le projet prêt, allez dans **SQL Editor** → **New query**.
3. Copiez tout le contenu du fichier `supabase/schema.sql`, collez-le et cliquez sur **Run**.
4. **Désactiver la confirmation d'email (recommandé pour créer des comptes coiffeurs rapidement)** :
   - Allez dans **Authentication** → **Providers** → **Email** et décochez **Confirm email** (ou gardez-le activé si vous préférez valider par email).
5. **Désactiver les inscriptions publiques** dans **Authentication** → **Settings** (ou **Sign In / Providers** selon l'interface). La création par le tableau de bord et celle faite par le gérant dans l'application restent possibles.
6. **Créer le premier compte Gérant** :
   - Allez dans **Authentication** → **Users** → **Add user** → **Create new user** (entrez votre email et mot de passe).
   - Ensuite, dans **SQL Editor**, exécutez la requête suivante en remplaçant par votre email pour passer votre compte en rôle `gerant` :
     ```sql
     UPDATE public.profiles
     SET role = 'gerant', commission_rate = 100, station_name = 'Direction'
     WHERE email = 'votre-email@exemple.dz';
     ```
7. **Verrouiller la création des comptes** : avant de déployer l'application, ouvrez le fichier `supabase/migrations/20261224072055_secure_barber_account_creation.sql` dans le SQL Editor et exécutez-le. Pour un projet déjà configuré, désactivez d'abord les inscriptions publiques, puis exécutez seulement cette migration, sans relancer tout `schema.sql`.
8. Récupérez vos clés dans **Project Settings** → **API** :
   - `Project URL` (`VITE_SUPABASE_URL`)
   - `anon public` key (`VITE_SUPABASE_ANON_KEY`)

---

### Étape 2 : Tester en local

1. Copiez `.env.example` vers `.env` :
   ```bash
   cp .env.example .env
   ```
   *(Sans fichier `.env`, l'application démarre automatiquement en **Mode Démo Local** pour vous permettre de tester toutes les interfaces immédiatement.)*
2. Renseignez vos clés Supabase dans `.env` :
   ```env
   VITE_SUPABASE_URL=https://votre-projet.supabase.co
   VITE_SUPABASE_ANON_KEY=votre-cle-anon-publique
   ```
3. Installez les dépendances et lancez le serveur de développement :
   ```bash
   npm install
   npm run dev
   ```
   Pour tester la création réelle de comptes coiffeurs avec Supabase, copiez aussi `.dev.vars.example` vers `.dev.vars`, renseignez ses deux valeurs, puis lancez `npm run build`, `npm run dev:worker` et `npm run dev` dans deux terminaux. Le mode démo reste disponible avec `npm run dev` seul.

---

### Étape 3 : Déployer sur GitHub & Cloudflare Workers

1. **Pousser sur GitHub** :
   ```bash
   git init
   git add .
   git commit -m "Initial commit: BarberShop DZ"
   git branch -M main
   git remote add origin https://github.com/VOTRE-COMPTE/barbershopdz.git
   git push -u origin main
   ```
2. **Déployer sur Cloudflare Workers** :
   - Connectez-vous à [dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages** → votre Worker `barbershopdz` → paramètres de build.
   - Sélectionnez votre dépôt `barbershopdz`.
   - Paramètres de build :
     - **Framework preset** : `Vite`
     - **Build command** : `npm run build`
     - **Deploy command** : `npx wrangler deploy`
   - Dans **Environment variables** (Production & Preview), ajoutez :
     - `VITE_SUPABASE_URL` = votre URL Supabase
     - `VITE_SUPABASE_ANON_KEY` = votre clé `anon` Supabase
   - Dans **Workers & Pages** → `barbershopdz` → **Settings** → **Variables and Secrets**, ajoutez `SUPABASE_URL` comme variable, puis `SUPABASE_SECRET_KEY` comme secret à partir de la page **API Keys** de Supabase. Ce secret reste côté serveur et ne doit jamais être ajouté à GitHub ni aux variables `VITE_*`.
   - Cliquez sur **Save and Deploy**. La création d'un compte coiffeur est alors vérifiée par le Worker avant l'appel à Supabase.

Pour le développement local du Worker, copiez `.dev.vars.example` vers `.dev.vars` et renseignez les valeurs localement. `.dev.vars` est ignoré par Git.
