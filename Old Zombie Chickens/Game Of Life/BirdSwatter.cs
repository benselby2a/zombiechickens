using System;
using System.Collections.Generic;
using System.Linq;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Audio;
using Microsoft.Xna.Framework.Content;
using Microsoft.Xna.Framework.GamerServices;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Input;
using Microsoft.Xna.Framework.Media;
using Microsoft.Xna.Framework.Net;
using Microsoft.Xna.Framework.Storage;

namespace BirdSwat
{


    public class BirdSwatter : Microsoft.Xna.Framework.Game
    {
        public static float SCALE = 0.7f;
        public float OPACITY = 1f;
        public int NUM_PLAYERS = 1;

        bool stats;
        bool menu;

        //Devices
        KeyboardState prevState = Keyboard.GetState();
        List<GamePadState> prevStateXbox;
        GraphicsDeviceManager graphics;
        SpriteBatch spriteBatch;
        GraphicsDevice device;
        int screenWidth = 1280;
        int screenHeight = 720;
        AudioEngine audioEngine;
        WaveBank waveBank;
        SoundBank soundBank;
        SpriteFont font;
        SpriteFont bigfont;

        //Textures
        Texture2D backgroundTexture;
        Texture2D block;
        Texture2D explosionTexture;
        Texture2D pickuptex;
        Texture2D title;
        Texture2D currentpickup;
        Texture2D hutch;
        Texture2D sightTex;
        Texture2D blood;
        Texture2D huthit;
        Texture2D eggsplat;
        Texture2D fencevert;
        Texture2D fencehoriz;
        Texture2D fog;
        Texture2D rain;

        //Text
        Texture2D logo;
        Texture2D resttex;
        Texture2D level;
        Texture2D pressenter;
        Texture2D[] numbers;
        Texture2D paused;
        Texture2D solo;
        Texture2D coop;
        Texture2D underline;
        Texture2D gameover;
        Texture2D kills;
        Texture2D levelstat;

        //Visible Objects
        Rectangle viewportRec;
        Rectangle[] border;
        bool displayBorder;
        bool isPaused = false;
        Hutch[] hutches;
        EnemyGen egen;
        CrateGenerator crates;
        Player[] players;

        //Utilities
        int currentlevel = -1;
        int numhutches = 5;
        float crateduration = 0;
        Random randomizer = new Random();
        List<ParticleData> particleList = new List<ParticleData>();
        List<Droplet> bloodlist = new List<Droplet>();
        List<Text> scrolling;

        List<Level> levels;
        List<Fence> fences;

        float rest = -1;
        float fogpos = 0;
        float leftlimit;
        float rightlimit;
        float toplimit;
        float bottomlimit;
        float endtime = 0;

        //Music
        Cue music;

        public BirdSwatter()
        {
            graphics = new GraphicsDeviceManager(this);
            Content.RootDirectory = "Content";
        }

        protected override void Initialize()
        {
            graphics.PreferredBackBufferWidth = screenWidth;
            graphics.PreferredBackBufferHeight = screenHeight;
            graphics.IsFullScreen = false;
            graphics.ApplyChanges();
            Window.Title = "Zombie Chickens";
            base.Initialize();
        }

        protected override void LoadContent()
        {
            menu = true;
            configureGraphics();
            setupEnemy();
            setupFxTextures();
            setupPlayer();
            setupCrates();
            setupLevels();
            setupBorder();
            setupText();
            setupHuts();
            configureSound();
            soundBank.PlayCue("zombiechickens");
        }

        void setupHuts()
        {
            fences = new List<Fence>();
            fencevert = Content.Load<Texture2D>("tex\\fencevert");
            fencehoriz = Content.Load<Texture2D>("tex\\fencehoriz");
            hutch = Content.Load<Texture2D>("tex\\hut");

            fences.Add(new Fence(new Vector2(screenWidth * 0.15f, screenHeight / 2), 1.5f, fencevert));
            fences.Add(new Fence(new Vector2(screenWidth * 0.85f, screenHeight / 2), 1.5f, fencevert));

            fences.Add(new Fence(new Vector2(screenWidth * .32f, screenHeight * 0.15f), 1.5f, fencehoriz));
            fences.Add(new Fence(new Vector2(screenWidth * .32f, screenHeight * 0.85f), 1.5f, fencehoriz));
            fences.Add(new Fence(new Vector2(screenWidth * .65f, screenHeight * 0.15f), 1.5f, fencehoriz));
            fences.Add(new Fence(new Vector2(screenWidth * .65f, screenHeight * 0.85f), 1.5f, fencehoriz));


            toplimit = screenHeight * 0.17f;
            bottomlimit = screenHeight * .77f;
            leftlimit = screenWidth * 0.16f;
            rightlimit = screenWidth * 0.82f;

            hutches = new Hutch[4];
            hutches[0] = new Hutch(new Vector2((float)(screenWidth * 0.4), (float)(screenHeight * .4)), 4, Content.Load<Texture2D>("tex\\hut"));
            hutches[1] = new Hutch(new Vector2((float)(screenWidth * 0.4), (float)(screenHeight * .57)), 4, Content.Load<Texture2D>("tex\\hut"));
            hutches[2] = new Hutch(new Vector2((float)(screenWidth * 0.6), (float)(screenHeight * .4)), 4, Content.Load<Texture2D>("tex\\hut"));
            hutches[3] = new Hutch(new Vector2((float)(screenWidth * 0.6), (float)(screenHeight * .57)), 4, Content.Load<Texture2D>("tex\\hut"));

        }


        void setupLevels()
        {
            levels = new List<Level>();
            levels.Add(new Level(3, 0.2f));
            levels.Add(new Level(5, 0.4f));
            levels.Add(new Level(7, 0.5f));
            levels.Add(new Level(10, 0.6f));
            levels.Add(new Level(14, 0.6f));
            levels.Add(new Level(20, 0.6f));
            levels.Add(new Level(25, 0.7f));
            levels.Add(new Level(30, 0.7f));
            levels.Add(new Level(40, 0.8f));
            levels.Add(new Level(50, 0.85f));
            //10
            levels.Add(new Level(65, 0.9f));
            levels.Add(new Level(70, 1f));
            levels.Add(new Level(80, 1.2f));
            levels.Add(new Level(90, 1.3f));
            levels.Add(new Level(120, 1.4f));
            levels.Add(new Level(150, 1.6f));
            levels.Add(new Level(200, 1.8f));
            levels.Add(new Level(250, 1.9f));
            levels.Add(new Level(300, 2f));
            levels.Add(new Level(350, 2.1f));
            //20
            levels.Add(new Level(400, 2.2f));
            levels.Add(new Level(450, 2.4f));
            levels.Add(new Level(500, 2.6f));
            levels.Add(new Level(550, 3f));
            levels.Add(new Level(600, 3.3f));
            levels.Add(new Level(650, 3.9f));
            levels.Add(new Level(700, 4.1f));
        }


        void setupText()
        {
            resttex = Content.Load<Texture2D>("text\\rest");
            pressenter = Content.Load<Texture2D>("text\\pressenter");
            paused = Content.Load<Texture2D>("text\\paused");

            solo = Content.Load<Texture2D>("text\\solo");
            coop = Content.Load<Texture2D>("text\\coop");
            underline = Content.Load<Texture2D>("text\\underline");

            gameover = Content.Load<Texture2D>("text\\gameover");
            kills = Content.Load<Texture2D>("text\\kills");
            levelstat = Content.Load<Texture2D>("text\\levelstat");

            scrolling = new List<Text>();
            scrolling.Add(new Text(false, Content.Load<Texture2D>("text\\desckinetic"), 0.8f));
            scrolling.Add(new Text(false, Content.Load<Texture2D>("text\\descpower"), 0.8f));
            scrolling.Add(new Text(false, Content.Load<Texture2D>("text\\desctactics"), 0.8f));
            scrolling.Add(new Text(false, Content.Load<Texture2D>("text\\upgradeavailable"), 0.6f));

            foreach (Player p in players)
            {

                p.upgrades.Add(new Text(false, Content.Load<Texture2D>("text\\kineticupgrade"), 0.6f));
                p.upgrades.Add(new Text(false, Content.Load<Texture2D>("text\\powerupgrade"), 0.6f));
                p.upgrades.Add(new Text(false, Content.Load<Texture2D>("text\\tacticsupgrade"), 0.6f));
            }


            level = Content.Load<Texture2D>("text\\level");
            numbers = new Texture2D[10];
            String pre = "text\\";
            for (int i = 0; i < 10; i++)
            {
                numbers[i] = Content.Load<Texture2D>(pre + i);
            }
        }

        void setupCrates()
        {
            crates = new CrateGenerator();
            crates.addCrate(Content.Load<Texture2D>("tex\\crate"), "life", 0, Content.Load<Texture2D>("text\\life"));
            crates.addCrate(Content.Load<Texture2D>("tex\\crate"), "bonuspoints", 1, Content.Load<Texture2D>("text\\ammo"));
            crates.addCrate(Content.Load<Texture2D>("tex\\crate"), "speedboost", 2, Content.Load<Texture2D>("text\\speedboost"));
            crates.addCrate(Content.Load<Texture2D>("tex\\crate"), "bang", 3, Content.Load<Texture2D>("text\\bomb"));
            // crates.addCrate(Content.Load<Texture2D>("tex\\crate"), "bang", 4, Content.Load<Texture2D>("text\\fire"));
            //crates.displayCrate(new Vector2(400, 400), 0);
        }


        void setupFxTextures()
        {
            explosionTexture = Content.Load<Texture2D>("tex\\exp");
            pickuptex = Content.Load<Texture2D>("tex\\pickup");
            title = Content.Load<Texture2D>("text\\zombiechickens");
            sightTex = Content.Load<Texture2D>("tex\\sight");
            blood = Content.Load<Texture2D>("tex\\blood");
            huthit = Content.Load<Texture2D>("tex\\huthit");
            eggsplat = Content.Load<Texture2D>("tex\\eggsplat");
            fog = Content.Load<Texture2D>("tex\\fog");
            rain = Content.Load<Texture2D>("tex\\rain");
        }

        void configureGraphics()
        {
            device = graphics.GraphicsDevice;
            spriteBatch = new SpriteBatch(device);
            //screenWidth = device.PresentationParameters.BackBufferWidth;
            //screenHeight = device.PresentationParameters.BackBufferHeight;
            backgroundTexture = Content.Load<Texture2D>("tex\\grass");
            logo = Content.Load<Texture2D>("tex\\logo");
            viewportRec = new Rectangle(0, 0, graphics.GraphicsDevice.Viewport.Width, graphics.GraphicsDevice.Viewport.Height);
        }

        void setupPlayer()
        {
            players = new Player[NUM_PLAYERS];
            Texture2D projtex = Content.Load<Texture2D>("tex\\egg");
            Weapon w = new Weapon(projtex, TextureTo2DArray(projtex), "gun2", "squash");
            Player player = new Player(new Vector2(screenWidth * .33f, screenHeight / 2), 10, w, Color.SteelBlue);
            player.texture = Content.Load<Texture2D>("tex\\base");
            player.col = TextureTo2DArray(player.texture);
            player.turret.texture = Content.Load<Texture2D>("tex\\turret");
            players[0] = player;
#if XBOX
            prevStateXbox = new List<GamePadState>();
            prevStateXbox.Add(GamePad.GetState(PlayerIndex.One));
#endif
            if (NUM_PLAYERS == 2)
            {
                w = new Weapon(projtex, TextureTo2DArray(projtex), "gun2", "squash");
                player = new Player(new Vector2(screenWidth * .66f, screenHeight / 2), 10, w, Color.DarkKhaki);
                player.texture = Content.Load<Texture2D>("tex\\base");
                player.col = TextureTo2DArray(player.texture);
                player.turret.texture = Content.Load<Texture2D>("tex\\turret");
                players[1] = player;
#if XBOX
                prevStateXbox.Add(GamePad.GetState(PlayerIndex.Two));
#endif
            }


            //player.bloodtex = Content.Load<Texture2D>("tex\\blood");
            //player.blood[0].tex = player.bloodtex;
        }

        void setupBorder()
        {
            border = new Rectangle[4];
            border[0] = new Rectangle(0, 0, screenWidth / 50, screenHeight);
            border[1] = new Rectangle(0, screenHeight - screenHeight / 50, screenWidth, screenHeight / 50);
            border[2] = new Rectangle(0, 0, screenWidth, screenHeight / 50);
            border[3] = new Rectangle(screenWidth - screenWidth / 50, 0, screenWidth / 50, screenHeight);
            block = Content.Load<Texture2D>("tex\\block");
        }

        void setupEnemy()
        {

            egen = new EnemyGen(1, screenWidth, screenHeight);

            egen.AddSound("c0");
            egen.AddSound("c2");
            egen.AddSound("c3");
            egen.AddSound("c4");
            egen.AddSound("c5");

            egen.AddSound("t0");
            egen.AddSound("t1");



            egen.addType(Content.Load<Texture2D>("tex\\chick"), 0.3f, TextureTo2DArray(Content.Load<Texture2D>("tex\\chick")), true, 1);
            egen.addType(Content.Load<Texture2D>("tex\\chicken"), 0.6f, TextureTo2DArray(Content.Load<Texture2D>("tex\\chicken")), false, 2);
            egen.addType(Content.Load<Texture2D>("tex\\turkey"), 0.6f, TextureTo2DArray(Content.Load<Texture2D>("tex\\turkey")), false, 6);
        }

        void configureSound()
        {
            audioEngine = new AudioEngine("Content/waves.xgs");
            waveBank = new WaveBank(audioEngine, "Content/myWaveBank.xwb");
            soundBank = new SoundBank(audioEngine, "Content/mySoundBank.xsb");
            font = Content.Load<SpriteFont>("font");
            bigfont = Content.Load<SpriteFont>("bigfont");
            music = soundBank.GetCue("happymenu");
        }

        protected override void UnloadContent()
        {
            // TODO: Unload any non ContentManager content here
        }

        void movement()
        {
            Vector2 up = new Vector2(0, -1);
            //Player movement
            foreach (Player player in players)
            {

                Matrix rotMatrix = Matrix.CreateRotationZ(player.angle);
                player.direction = Vector2.Transform(up, rotMatrix);
                player.direction *= player.speed;
                player.position += player.direction;
                player.turret.position = player.position;

                //player.blood[0].location = player.position;

                //Sight
                player.sight = player.turret.position;
                rotMatrix = Matrix.CreateRotationZ(player.turret.angle);
                Vector2 s = Vector2.Transform(up, rotMatrix);
                player.sight += s * 250;


            }

            //Enemy movement
            foreach (Enemy e in egen.enemies)
            {
                if (e != null && e.isAlive)
                {
                    Matrix rotMatrix2 = Matrix.CreateRotationZ(e.angle);
                    e.direction = Vector2.Transform(up, rotMatrix2);
                    e.direction *= e.speed;
                    e.position += e.direction;
                }
            }

        }

        void updateShell()
        {
            foreach (Player player in players)
            {
                foreach (Projectile p in player.projectile)
                {
                    if (p.isAlive)
                    {
                        Vector2 up = new Vector2(0, -1);
                        Matrix rotMatrix = Matrix.CreateRotationZ(p.angle);
                        p.direction = Vector2.Transform(up, rotMatrix);
                        p.direction *= p.speed;
                        p.position += p.direction;
                    }
                }
            }
        }

        void playerOne(GameTime game)
        {

            float now = (float)game.TotalGameTime.TotalMilliseconds;
            Player player = players[0];
            KeyboardState k = Keyboard.GetState();

            if (Math.Abs(player.speed) < 1)
                soundBank.PlayCue("tank");
            else
                soundBank.PlayCue("moving");

            if (k.IsKeyDown(Keys.Up) && prevState.IsKeyUp(Keys.Up))
            {
                soundBank.PlayCue("rev");
            }

            if (k.IsKeyDown(Keys.Up))
            {

                player.speed += 0.06f;
            }
            if (k.IsKeyDown(Keys.Down))
            {
                player.speed -= 0.3f;
            }
            if (k.IsKeyDown(Keys.Left))
            {
                player.angle -= 0.04f;
                player.turret.angle -= 0.04f;
                //player.blood[0].angle -= 0.07f;
            }
            if (k.IsKeyDown(Keys.Right))
            {
                player.angle += 0.04f;
                player.turret.angle += 0.04f;
                //player.blood[0].angle += 0.07f;
            }

            if (k.IsKeyDown(Keys.N))
            {
                player.turret.angle -= 0.03f;
            } if (k.IsKeyDown(Keys.M))
            {
                player.turret.angle += 0.03f;
            }

            if (k.IsKeyDown(Keys.RightControl))// && prevState.IsKeyDown(Keys.Space))
            {
                if (player.Fire(game))
                    soundBank.PlayCue(player.getWeapon().shootsnd);
            }

            if (k.IsKeyUp(Keys.NumPad1) && prevState.IsKeyDown(Keys.NumPad1) && player.upgrades[0].isVisible)
            {
                if (player.incKinetic())
                {
                    soundBank.PlayCue("kinetic");
                    soundBank.PlayCue("upgrade");
                    player.points -= player.weapon.cost[player.weapon.level_kinetic - 1];
                    manageUpgrades(0, now);
                }

            }
            if (k.IsKeyUp(Keys.NumPad2) && prevState.IsKeyDown(Keys.NumPad2) && player.upgrades[1].isVisible)
            {
                if (player.incPower())
                {
                    soundBank.PlayCue("power");
                    soundBank.PlayCue("upgrade");
                    player.points -= player.weapon.cost[player.weapon.level_power - 1];
                    manageUpgrades(1, now);
                }

            }
            if (k.IsKeyUp(Keys.NumPad3) && prevState.IsKeyDown(Keys.NumPad3) && player.upgrades[2].isVisible)
            {

                if (player.incTactics())
                {
                    soundBank.PlayCue("tactics");
                    soundBank.PlayCue("upgrade");
                    player.points -= player.weapon.cost[player.weapon.level_tactics - 1];
                    manageUpgrades(2, now);
                }
            }


            player.speed = MathHelper.Clamp(player.speed, -1f, player.maxspeed);
        }

        void playerXbox(GameTime game, int playerid, PlayerIndex p)
        {

            float now = (float)game.TotalGameTime.TotalMilliseconds;
            Player player = players[playerid];
            GamePadState q = prevStateXbox[playerid];
            GamePadState k = GamePad.GetState(p);


            if (Math.Abs(player.speed) < 1)
                soundBank.PlayCue("tank");
            else
                soundBank.PlayCue("moving");

            float x = k.ThumbSticks.Left.X;
            float y = k.ThumbSticks.Left.Y;

            float angle = (float)Math.Atan2(y, x);

            player.angle = angle;

            float speed = (float)(new Vector2(x, y).Length()) * player.maxspeed;

            player.speed = player.maxspeed * speed;

            x = k.ThumbSticks.Right.X;
            y = k.ThumbSticks.Right.Y;

            angle = (float)Math.Atan2(y, x);

            player.turret.angle = angle;


            if (k.Triggers.Right > 0)// && prevState.IsKeyDown(Keys.Space))
            {
                if (player.Fire(game))
                    soundBank.PlayCue(player.getWeapon().shootsnd);
            }

            if (k.IsButtonUp(Buttons.X) && q.IsButtonDown(Buttons.X) && player.upgrades[0].isVisible)
            {
                if (player.incKinetic())
                {
                    soundBank.PlayCue("kinetic");
                    soundBank.PlayCue("upgrade");
                    player.points -= player.weapon.cost[player.weapon.level_kinetic - 1];
                    manageUpgrades(0, now);
                }

            }
            if (k.IsButtonUp(Buttons.Y) && q.IsButtonDown(Buttons.Y) && player.upgrades[1].isVisible)
            {
                if (player.incPower())
                {
                    soundBank.PlayCue("power");
                    soundBank.PlayCue("upgrade");
                    player.points -= player.weapon.cost[player.weapon.level_power - 1];
                    manageUpgrades(1, now);
                }

            }
            if (k.IsButtonUp(Buttons.B) && q.IsButtonDown(Buttons.B) && player.upgrades[2].isVisible)
            {

                if (player.incTactics())
                {
                    soundBank.PlayCue("tactics");
                    soundBank.PlayCue("upgrade");
                    player.points -= player.weapon.cost[player.weapon.level_tactics - 1];
                    manageUpgrades(2, now);
                }
            }


            player.speed = MathHelper.Clamp(player.speed, -1f, player.maxspeed);
        }


        void playerTwo(GameTime game)
        {

            float now = (float)game.TotalGameTime.TotalMilliseconds;
            Player player = players[1];
            KeyboardState k = Keyboard.GetState();

            if (Math.Abs(player.speed) < 1)
                soundBank.PlayCue("tank");
            else
                soundBank.PlayCue("moving");

            if (k.IsKeyDown(Keys.W) && prevState.IsKeyUp(Keys.W))
            {
                soundBank.PlayCue("rev");
            }

            if (k.IsKeyDown(Keys.W))
            {

                player.speed += 0.06f;
            }
            if (k.IsKeyDown(Keys.S))
            {
                player.speed -= 0.3f;
            }
            if (k.IsKeyDown(Keys.A))
            {
                player.angle -= 0.04f;
                player.turret.angle -= 0.04f;
                //player.blood[0].angle -= 0.07f;
            }
            if (k.IsKeyDown(Keys.D))
            {
                player.angle += 0.04f;
                player.turret.angle += 0.04f;
                //player.blood[0].angle += 0.07f;
            }

            if (k.IsKeyDown(Keys.Q))
            {
                player.turret.angle -= 0.03f;
            } if (k.IsKeyDown(Keys.E))
            {
                player.turret.angle += 0.03f;
            }

            if (k.IsKeyDown(Keys.LeftControl))// && prevState.IsKeyDown(Keys.Space))
            {
                if (player.Fire(game))
                    soundBank.PlayCue(player.getWeapon().shootsnd);
            }

            if (k.IsKeyUp(Keys.D1) && prevState.IsKeyDown(Keys.D1) && player.upgrades[0].isVisible)
            {
                if (player.incKinetic())
                {
                    soundBank.PlayCue("kinetic");
                    soundBank.PlayCue("upgrade");
                    player.points -= player.weapon.cost[player.weapon.level_kinetic - 1];
                    manageUpgrades(0, now);
                }

            }
            if (k.IsKeyUp(Keys.D2) && prevState.IsKeyDown(Keys.D2) && player.upgrades[1].isVisible)
            {
                if (player.incPower())
                {
                    soundBank.PlayCue("power");
                    soundBank.PlayCue("upgrade");
                    player.points -= player.weapon.cost[player.weapon.level_power - 1];
                    manageUpgrades(1, now);
                }

            }
            if (k.IsKeyUp(Keys.D3) && prevState.IsKeyDown(Keys.D3) && player.upgrades[2].isVisible)
            {

                if (player.incTactics())
                {
                    soundBank.PlayCue("tactics");
                    soundBank.PlayCue("upgrade");
                    player.points -= player.weapon.cost[player.weapon.level_tactics - 1];
                    manageUpgrades(2, now);
                }
            }


            player.speed = MathHelper.Clamp(player.speed, -1f, player.maxspeed);
            players[1] = player;
        }


        void keyboard(GameTime game)
        {

            if (!isPaused)
            {
#if !XBOX

                playerOne(game);
                if (NUM_PLAYERS == 2)
                {
                    playerTwo(game);
                }
#endif
                playerXbox(game, 0, PlayerIndex.One);
                if (NUM_PLAYERS == 2)
                {
                    playerXbox(game, 1, PlayerIndex.Two);
                }
            
            }

            KeyboardState k = Keyboard.GetState();

            if (k.IsKeyUp(Keys.P) && prevState.IsKeyDown(Keys.P))
            {
                if (isPaused)
                {
                    isPaused = false;
                }
                else
                {
                    isPaused = true;
                }
            }







        }

        void manageUpgrades(int i, float now)
        {
            scrolling[i].isVisible = true;
            scrolling[i].age = 3000f;
            scrolling[i].Deathtime = now + 3000f;
        }

        protected override void Update(GameTime gameTime)
        {
#if XBOX
            if (GamePad.GetState(PlayerIndex.One).Buttons.Back == ButtonState.Pressed)
            {
                if (menu)
                {
                    this.Exit();
                }
                else
                {
                    menu = true;
                    stats = false;
                    endtime = (float)gameTime.TotalGameTime.TotalMilliseconds;
                    if (music.Name.Equals("happymenu") == false)
                    {
                        music.Stop(AudioStopOptions.AsAuthored);
                        music = soundBank.GetCue("happymenu");
                        music.Play();
                    }


                }
            }
#endif
            if (Keyboard.GetState().IsKeyUp(Keys.Escape) && prevState.IsKeyDown(Keys.Escape))
            {
                if (menu)
                {
                    this.Exit();
                }
                else
                {
                    menu = true;
                    stats = false;
                    endtime = (float)gameTime.TotalGameTime.TotalMilliseconds;
                    if (music.Name.Equals("happymenu") == false)
                    {
                        music.Stop(AudioStopOptions.AsAuthored);
                        music = soundBank.GetCue("happymenu");
                        music.Play();
                    }


                }
            }


            if (stats)
            {
                if (music.Name.Equals("happymenu") == false)
                {
                    updateFog(gameTime);
                    if (randomizer.NextDouble() < 0.05)
                    {
                        addBlood(new Vector2((float)randomizer.NextDouble() * screenWidth, (float)randomizer.NextDouble() * screenHeight), (float)gameTime.TotalGameTime.TotalMilliseconds, blood, 5000);
                    }
                    music.Stop(AudioStopOptions.AsAuthored);
                    music = soundBank.GetCue("happymenu");
                    music.Play();
                }
            }


            else if (menu)
            {
                KeyboardState k = Keyboard.GetState();
                updateFog(gameTime);
                if (!music.IsPlaying)
                {
                    music.Play();
                }
                if (randomizer.NextDouble() < 0.05)
                {
                    addBlood(new Vector2((float)randomizer.NextDouble() * screenWidth, (float)randomizer.NextDouble() * screenHeight), (float)gameTime.TotalGameTime.TotalMilliseconds, blood, 5000);
                }

                //soundBank.PlayCue("music");
                //movement();
                if (k.IsKeyUp(Keys.Enter) && prevState.IsKeyDown(Keys.Enter))
                {
                    //LoadContent();
                    menu = false;
                    music.Stop(AudioStopOptions.AsAuthored);
                    music = soundBank.GetCue("happygame");

                    configureGraphics();
                    setupEnemy();
                    setupFxTextures();
                    setupPlayer();
                    setupCrates();
                    setupLevels();
                    setupBorder();
                    setupText();
                    setupHuts();
                    //configureSound();



                    bloodlist.Clear();
                    music.Play();
                    numhutches = 4;
                    currentlevel = -1;
                    stats = false;
                    egen.killAll();
                    rest = (float)gameTime.TotalGameTime.TotalMilliseconds + 2500f;

                    //egen.spawnAll(levels[currentlevel].enemynumber, levels[currentlevel].enemyspeed);
                }
                if (k.IsKeyDown(Keys.Right))
                {
                    NUM_PLAYERS = 2;
                }
                if (k.IsKeyDown(Keys.Left))
                {
                    NUM_PLAYERS = 1;
                }

#if XBOX
                if (GamePad.GetState(PlayerIndex.One).IsButtonUp(Buttons.Start) && prevStateXbox[0].IsButtonDown(Buttons.Start))
                {
                    //LoadContent();
                    menu = false;
                    music.Stop(AudioStopOptions.AsAuthored);
                    music = soundBank.GetCue("happygame");

                    configureGraphics();
                    setupEnemy();
                    setupFxTextures();
                    setupPlayer();
                    setupCrates();
                    setupLevels();
                    setupBorder();
                    setupText();
                    setupHuts();
                    //configureSound();



                    bloodlist.Clear();
                    music.Play();
                    numhutches = 4;
                    currentlevel = -1;
                    stats = false;
                    egen.killAll();
                    rest = (float)gameTime.TotalGameTime.TotalMilliseconds + 2500f;

                    //egen.spawnAll(levels[currentlevel].enemynumber, levels[currentlevel].enemyspeed);
                }
                if (GamePad.GetState(PlayerIndex.One).DPad.Right == ButtonState.Pressed)
                {
                    NUM_PLAYERS = 2;
                }
                if (GamePad.GetState(PlayerIndex.One).DPad.Left == ButtonState.Pressed)
                {
                    NUM_PLAYERS = 1;
                }
#endif
            }
            else
            {
                keyboard(gameTime);
                if (!isPaused)
                {

                    manageGame(gameTime);
                    //soundBank.PlayCue("music");
                    checkWeapons(gameTime);
                    countHutches();
                    movement();
                    updateFog(gameTime);
                    checkUpgrades(gameTime);
                    updateShell();
                    CheckCollisions(gameTime);
                    if (particleList.Count > 0)
                        UpdateParticles(gameTime);
                    if (bloodlist.Count > 0)
                        updateBlood(gameTime);
                    updateRain(gameTime);
                }
            }
#if XBOX
            prevStateXbox[0] = GamePad.GetState(PlayerIndex.One);
            if (NUM_PLAYERS == 2)
            {
                prevStateXbox[1] = GamePad.GetState(PlayerIndex.Two);
            }
#endif

            audioEngine.Update();
            base.Update(gameTime);
        }

        void updateRain(GameTime gameTime)
        {
            soundBank.PlayCue("rain");
            if (randomizer.NextDouble() < 0.5)
            {
                addBlood(new Vector2((float)randomizer.NextDouble() * screenWidth, (float)randomizer.NextDouble() * screenHeight), (float)gameTime.TotalGameTime.TotalMilliseconds, rain, 1000);
            }
        }

        void updateFog(GameTime g)
        {
            float now = (float)g.TotalGameTime.Milliseconds;
            if (OPACITY <= 0.4f)
            {
                fogpos = 0;
            }
            else
            {
                fogpos += 0.25f;
            }
        }

        void updateBlood(GameTime game)
        {
            float now = (float)game.TotalGameTime.TotalMilliseconds;
            for (int i = 0; i < bloodlist.Count; i++)
            {
                if (bloodlist[i].Deathtime < now)
                {
                    bloodlist.RemoveAt(i);
                }
            }
        }

        void manageGame(GameTime game)
        {
            float now = (float)game.TotalGameTime.TotalMilliseconds;

            if (numhutches == 0)
            {
                stats = true;
                endtime = now;

            }

            if (currentlevel < 0 || levels[currentlevel].kills == levels[currentlevel].maxenemy)
            {
                if (rest == -1)
                {
                    rest = now + 5000f;
                    soundBank.PlayCue("levelup");
                }
                else if (rest < now)
                {
                    rest = -1;
                    if (currentlevel < levels.Count - 1)
                    {
                        currentlevel++;
                        egen.setupEnemies(levels[currentlevel].maxenemy, levels[currentlevel].enemyspeed);
                    }
                }
            }
            else if (levels[currentlevel].currentenemy < levels[currentlevel].maxenemy)
            {

                if (randomizer.NextDouble() < 0.03)
                {
                    int limit = randomizer.Next(levels[currentlevel].maxenemy / 10 + 1);
                    limit = (int)MathHelper.Clamp(limit, 1, 200);
                    for (int i = 0; i < limit; i++)
                    {
                        if (levels[currentlevel].currentenemy < levels[currentlevel].maxenemy)
                        {
                            Level l = levels[currentlevel];
                            egen.spawnOne();
                            levels[currentlevel].currentenemy++;
                        }
                    }
                }
            }



        }

        void checkUpgrades(GameTime game)
        {
            foreach (Player player in players)
            {
                bool[] oldstatus = new bool[3];
                for (int i = 0; i < 3; i++)
                {
                    oldstatus[i] = player.upgrades[i].isVisible;
                }

                float now = (float)game.TotalGameTime.TotalMilliseconds;
                int kineticlevel = player.weapon.level_kinetic;
                int powerlevel = player.weapon.level_power;
                int tacticslevel = player.weapon.level_tactics;

                int kineticcost = player.weapon.cost[kineticlevel];
                int powercost = player.weapon.cost[powerlevel];
                int tacticscost = player.weapon.cost[tacticslevel];

                if (kineticcost < player.points && kineticlevel < 8)
                {
                    player.upgrades[0].isVisible = true;
                }
                else
                {
                    player.upgrades[0].isVisible = false;
                }

                if (powercost < player.points && powerlevel < 8)
                {
                    player.upgrades[1].isVisible = true;
                }
                else
                {
                    player.upgrades[1].isVisible = false;
                }

                if (tacticscost < player.points && tacticslevel < 8)
                {
                    player.upgrades[2].isVisible = true;
                }
                else
                {
                    player.upgrades[2].isVisible = false;
                }


                for (int i = 0; i < 3; i++)
                {
                    if (player.upgrades[i].isVisible && oldstatus[i] == false)
                    {
                        soundBank.PlayCue("upgrade 2");
                        scrolling[3].isVisible = true;
                        scrolling[3].age = 3000;
                        scrolling[3].Deathtime = now + 3000;
                    }
                }


                foreach (Text t in scrolling)
                {
                    if (t.Deathtime < now)
                    {
                        t.isVisible = false;
                    }
                }
            }
        }





        void checkWeapons(GameTime game)
        {
            foreach (Player player in players)
            {
                float now = (float)game.TotalGameTime.TotalMilliseconds;
                for (int i = 0; i < player.projectile.Count; i++)
                {
                    Projectile p = player.projectile[i];
                    if (p.isAlive)
                    {
                        if (now - p.birthtime >= p.maxage)
                        {
                            p.isAlive = false;
                            AddExplosion(p.position, 3, 10f, 1000f, game, eggsplat);
                        }
                    }
                }
            }
        }

        void countHutches()
        {
            int i = 0;
            foreach (Hutch h in hutches)
            {
                if (h.isAlive)
                {
                    i++;
                }
            }
            numhutches = i;
        }

        private Vector2 TexturesCollide(Color[,] tex1, Matrix mat1, Color[,] tex2, Matrix mat2)
        {
            Matrix mat1to2 = mat1 * Matrix.Invert(mat2);

            int width1 = tex1.GetLength(0);
            int height1 = tex1.GetLength(1);
            int width2 = tex2.GetLength(0);
            int height2 = tex2.GetLength(1);

            for (int x1 = 0; x1 < width1; x1++)
            {
                for (int y1 = 0; y1 < height1; y1++)
                {
                    Vector2 pos1 = new Vector2(x1, y1);
                    Vector2 pos2 = Vector2.Transform(pos1, mat1to2);

                    int x2 = (int)pos2.X;
                    int y2 = (int)pos2.Y;
                    if ((x2 >= 0) && (x2 < width2))
                    {
                        if ((y2 >= 0) && (y2 < height2))
                        {
                            if (tex1[x1, y1].A > 0)
                            {
                                if (tex2[x2, y2].A > 0)
                                {
                                    Vector2 screenPos = Vector2.Transform(pos1, mat1);
                                    return screenPos;
                                }
                            }
                        }
                    }
                }
            }

            return new Vector2(-1, -1);
        }

        private void CheckPlayerOutOfScreen(Player player)
        {
            if (player.position.Y > bottomlimit)
            {
                displayBorder = true;
                player.speed = 0;
                player.position.Y--;
            }
            else if (player.position.X < leftlimit)
            {
                displayBorder = true;
                player.speed = 0;
                player.position.X++;
            }
            else if (player.position.X > rightlimit)
            {
                displayBorder = true;
                player.speed = 0;
                player.position.X--;
            }
            else if (player.position.Y < toplimit)
            {
                displayBorder = true;
                player.speed = 0;
                player.position.Y++;
            }
            else
            {
                displayBorder = false;
            }
        }

        bool withinGameArea(Enemy e)
        {
            bool displayBorder = false;
            {
                if (e.position.Y > bottomlimit)
                {
                    displayBorder = true;

                }
                else if (e.position.X < leftlimit)
                {
                    displayBorder = true;
                }
                else if (e.position.X > rightlimit)
                {
                    displayBorder = true;
                }
                else if (e.position.Y < toplimit)
                {
                    displayBorder = true;
                }
                if (displayBorder == true)
                {
                    return false;
                }
                else
                {
                    return true;
                }
            }
        }


        private void CheckEnemyOutOfScreen()
        {
            bool enemyOut = false;
            for (int i = 0; i < egen.enemies.Length; i++)
            {
                Enemy e = egen.enemies[i];
                if (e != null && e.isAlive)
                {
                    enemyOut = e.position.Y > screenHeight + 50;
                    enemyOut |= e.position.X < 0;
                    enemyOut |= e.position.X > screenWidth + 100;
                    enemyOut |= e.position.Y < -30;
                    if (enemyOut)
                    {
                        egen.killEnemy(i);
                        levels[currentlevel].killEnemy();
                    }
                }
            }
            foreach (Player player in players)
            {
                foreach (Projectile p in player.projectile)
                {
                    enemyOut = p.position.Y > screenHeight;
                    enemyOut |= p.position.X < 0;
                    enemyOut |= p.position.X > screenWidth;
                    enemyOut |= p.position.Y < 0;
                    if (enemyOut)
                    {
                        p.isAlive = false;
                    }
                }
            }
        }

        private Vector2 CheckCrushCollision(Player player)
        {
            Matrix creatureMat = Matrix.CreateTranslation(-player.texture.Width / 2, -player.texture.Height / 2, 0) * Matrix.CreateRotationZ(player.angle) * Matrix.CreateScale(player.scale) * Matrix.CreateTranslation(player.position.X, player.position.Y, 0);

            for (int i = 0; i < egen.enemies.Length; i++)
            {
                Enemy enemy = egen.enemies[i];
                if (enemy != null && enemy.isAlive && Vector2.Distance(enemy.position, player.position) < 70)
                {
                    Matrix enemymat = Matrix.CreateTranslation(-enemy.texture.Width / 2, -enemy.texture.Height / 2, 0) * Matrix.CreateRotationZ(enemy.angle) * Matrix.CreateScale(enemy.scale) * Matrix.CreateTranslation(enemy.position.X, enemy.position.Y, 0);
                    Vector2 collision = TexturesCollide(enemy.col, enemymat, player.col, creatureMat);

                    if (collision.X > -1 && enemy.squashable)
                    {
                        string sound = Convert.ToString(egen.killEnemy(i));
                        levels[currentlevel].killEnemy();
                        soundBank.PlayCue(sound);
                        soundBank.PlayCue("squash");
                        player.points++;
                        player.score++;
                        if (withinGameArea(enemy))
                            crates.dropCrate(collision, 10);
                        return collision;
                    }
                }
            }
            return new Vector2(-1, -1);
        }

        private Vector2 CheckCrateCollision(GameTime g, Player player)
        {
            Matrix creatureMat = Matrix.CreateTranslation(-player.texture.Width / 2, -player.texture.Height / 2, 0) * Matrix.CreateRotationZ(player.angle) * Matrix.CreateScale(player.scale) * Matrix.CreateTranslation(player.position.X, player.position.Y, 0);

            for (int i = 0; i < crates.element.Count; i++)
            {
                Crate c = crates.element[i];
                if (c.visible && Vector2.Distance(c.position, player.position) < 40)
                {
                    Matrix enemymat = Matrix.CreateTranslation(-c.texture.Width / 2, -c.texture.Height / 2, 0) * Matrix.CreateRotationZ(c.angle) * Matrix.CreateScale(c.scale) * Matrix.CreateTranslation(c.position.X, c.position.Y, 0);
                    Vector2 collision = TexturesCollide(c.col, enemymat, player.col, creatureMat);

                    if (collision.X > -1)
                    {
                        crateAction(c, g, player);

                        return collision;
                    }
                }
            }
            return new Vector2(-1, -1);
        }

        void crateAction(Crate c, GameTime g, Player player)
        {
            soundBank.PlayCue("pickup");
            soundBank.PlayCue(c.name);
            crates.removeCrate(c.id);
            currentpickup = c.text;
            switch (c.id)
            {
                case 0:
                    foreach (Hutch h in hutches)
                    {
                        if (h.isAlive)
                        {
                            h.lives++;
                        }
                    }
                    break;
                case 1:
                    player.points += 50;
                    player.score += 50;
                    break;
                case 2:
                    player.incmax();
                    break;
                case 3:
                    bombEnemies(g);
                    AddExplosion(c.position, 3, 50.0f, 4000.0f, g, explosionTexture);
                    break;
                default:
                    Console.WriteLine("Invalid crate");
                    break;
            }
        }

        void bombEnemies(GameTime gameTime)
        {
            foreach (Enemy e in egen.enemies)
            {
                if (e != null && e.isAlive && randomizer.NextDouble() > 0.33)
                {
                    e.isAlive = false;
                    //soundBank.PlayCue("bang");
                    AddExplosion(e.position, 5, 20.0f, 500.0f, gameTime, explosionTexture);
                    addBlood(e.position, (float)gameTime.TotalGameTime.TotalMilliseconds, blood, 5000);
                    levels[currentlevel].killEnemy();
                }
            }
        }

        private Vector2 CheckShellCollision(Player player)
        {
            foreach (Projectile p in player.projectile)
            {
                if (p.isAlive)
                {
                    Matrix creatureMat = Matrix.CreateTranslation(-player.texture.Width / 2, -player.texture.Height / 2, 0) * Matrix.CreateRotationZ(player.angle) * Matrix.CreateScale(player.scale) * Matrix.CreateTranslation(player.position.X, player.position.Y, 0);
                    Matrix shellMat = Matrix.CreateTranslation(-p.texture.Width / 2, -p.texture.Height / 2, 0) * Matrix.CreateRotationZ(p.angle) * Matrix.CreateScale(p.scale) * Matrix.CreateTranslation(p.position.X, p.position.Y, 0);
                    for (int i = 0; i < egen.enemies.Length; i++)
                    {
                        Enemy enemy = egen.enemies[i];
                        if (enemy != null && enemy.isAlive && Vector2.Distance(enemy.position, p.position) < 30)
                        {
                            Matrix enemymat = Matrix.CreateTranslation(-enemy.texture.Width / 2, -enemy.texture.Height / 2, 0) * Matrix.CreateRotationZ(enemy.angle) * Matrix.CreateScale(enemy.scale) * Matrix.CreateTranslation(enemy.position.X, enemy.position.Y, 0);
                            Vector2 collision = TexturesCollide(enemy.col, enemymat, p.projectilecol, shellMat);

                            if (collision.X > -1)
                            {
                                string sound = Convert.ToString(egen.hitEnemy(i, p.dmg));
                                if (sound != null) //creature dead
                                {
                                    soundBank.PlayCue(sound);
                                    player.points++;
                                    player.score++;
                                    p.passthrough--;
                                    levels[currentlevel].killEnemy();
                                    if (withinGameArea(enemy))
                                        crates.dropCrate(collision, 15);
                                }
                                else // creature alive
                                {
                                    p.isAlive = false;
                                }
                                if (p.passthrough <= 0)
                                {
                                    p.isAlive = false;
                                }

                                soundBank.PlayCue(p.hitsnd);

                                //currentpickup = null;
                                return collision;
                            }
                        }
                    }
                }
            }
            return new Vector2(-1, -1);
        }

        private Vector2 CheckHutchCollision(Player player)
        {
            foreach (Hutch p in hutches)
            {
                if (p.isAlive)
                {
                    Matrix creatureMat = Matrix.CreateTranslation(-player.texture.Width / 2, -player.texture.Height / 2, 0) * Matrix.CreateRotationZ(player.angle) * Matrix.CreateScale(player.scale) * Matrix.CreateTranslation(player.position.X, player.position.Y, 0);
                    Matrix shellMat = Matrix.CreateTranslation(-p.texture.Width / 2, -p.texture.Height / 2, 0) * Matrix.CreateRotationZ(p.angle) * Matrix.CreateScale(p.scale) * Matrix.CreateTranslation(p.position.X, p.position.Y, 0);
                    for (int i = 0; i < egen.enemies.Length; i++)
                    {
                        Enemy enemy = egen.enemies[i];
                        if (enemy != null && enemy.isAlive && Vector2.Distance(enemy.position, p.position) < 90)
                        {
                            int xPos = (int)enemy.position.X;
                            int yPos = (int)enemy.position.Y;

                            Matrix enemymat = Matrix.CreateTranslation(-enemy.texture.Width / 2, -enemy.texture.Height / 2, 0) * Matrix.CreateRotationZ(enemy.angle) * Matrix.CreateScale(enemy.scale) * Matrix.CreateTranslation(xPos + 20, yPos - 10, 0);
                            Vector2 collision = TexturesCollide(enemy.col, enemymat, p.col, shellMat);

                            if (collision.X > -1)
                            {
                                egen.killEnemy(i);
                                levels[currentlevel].killEnemy();
                                p.loselife();
                                soundBank.PlayCue("bang");
                                //currentpickup = null;
                                return collision;
                            }
                        }
                    }
                }
            }
            return new Vector2(-1, -1);
        }

        /*private Vector2 CheckPlayerHutchCollision()
        {
            foreach (Hutch p in hutches)
            {
                if (p.isAlive)
                {
                    Matrix creatureMat = Matrix.CreateTranslation(-player.texture.Width / 2, -player.texture.Height / 2, 0) * Matrix.CreateRotationZ(player.angle) * Matrix.CreateScale(player.scale) * Matrix.CreateTranslation(player.position.X, player.position.Y, 0);
                    Matrix shellMat = Matrix.CreateTranslation(-p.texture.Width / 2, -p.texture.Height / 2, 0) * Matrix.CreateRotationZ(p.angle) * Matrix.CreateScale(p.scale) * Matrix.CreateTranslation(p.position.X, p.position.Y, 0);
                    for (int i = 0; i < egen.enemies.Length; i++)
                    {
                        Enemy enemy = egen.enemies[i];
                        if (enemy.isAlive && Vector2.Distance(enemy.position, p.position) < p.texture.Height * 1.5)
                        {
                            int xPos = (int)enemy.position.X;
                            int yPos = (int)enemy.position.Y;

                            Matrix enemymat = Matrix.CreateTranslation(-enemy.texture.Width / 2, -enemy.texture.Height / 2, 0) * Matrix.CreateRotationZ(enemy.angle) * Matrix.CreateScale(enemy.scale) * Matrix.CreateTranslation(xPos + 20, yPos - 10, 0);
                            Vector2 collision = TexturesCollide(enemy.col, enemymat, p.col, shellMat);

                            if (collision.X > -1)
                            {
                                egen.killEnemy(i);
                                levels[currentlevel].killEnemy();
                                p.loselife();
                                soundBank.PlayCue("bang");
                                //currentpickup = null;
                                return collision;
                            }
                        }
                    }
                }
            }
            return new Vector2(-1, -1);
        }*/

        private void addBlood(Vector2 p, float now, Texture2D tex, float age)
        {
            Droplet b = new Droplet();
            b.age = age;
            b.Deathtime = now + age;
            b.Position = p;
            b.Angle = (float)randomizer.Next() * MathHelper.ToRadians(360);
            b.Scale = (float)randomizer.NextDouble() * 2f + 1;
            b.tex = tex;
            bloodlist.Add(b);
        }

        private void CheckCollisions(GameTime gameTime)
        {
            foreach (Player player in players)
            {
                float now = (float)gameTime.TotalGameTime.TotalMilliseconds;
                Vector2 c = CheckShellCollision(player);
                if (c.X > 0)
                {
                    AddExplosion(c, 5, 30.0f, 1000.0f, gameTime, explosionTexture);
                    addBlood(c, now, blood, 5000);
                }
                c = CheckCrushCollision(player);
                if (c.X > 0)
                {
                    addBlood(c, now, blood, 5000);
                }
                CheckPlayerOutOfScreen(player);
                CheckEnemyOutOfScreen();
                c = CheckCrateCollision(gameTime, player);

                if (c.X > 0)
                {
                    AddExplosion(c, 10, 200.0f, 4000.0f, gameTime, pickuptex);
                    crateduration = now + 5000.0f;
                }

                c = CheckHutchCollision(player);
                if (c.X > 0)
                {
                    AddExplosion(c, 10, 25.0f, 2000.0f, gameTime, huthit);
                }

                if (currentpickup != null && crateduration < now)
                {
                    currentpickup = null;
                }
            }
        }

        private void AddExplosion(Vector2 explosionPos, int numberOfParticles, float size, float maxAge, GameTime gameTime, Texture2D tex)
        {
            for (int i = 0; i < numberOfParticles; i++)
                AddExplosionParticle(explosionPos, size, maxAge, gameTime, tex);
        }

        private void AddExplosionParticle(Vector2 explosionPos, float explosionSize, float maxAge, GameTime gameTime, Texture2D tex)
        {
            ParticleData particle = new ParticleData();

            particle.OrginalPosition = explosionPos;
            particle.Position = particle.OrginalPosition;

            particle.BirthTime = (float)gameTime.TotalGameTime.TotalMilliseconds;
            particle.MaxAge = maxAge;
            particle.Scaling = 0.25f;
            particle.ModColor = Color.White;
            particle.tex = tex;

            float particleDistance = (float)randomizer.NextDouble() * explosionSize;
            Vector2 displacement = new Vector2(particleDistance, 0);
            float angle = MathHelper.ToRadians(randomizer.Next(360));
            displacement = Vector2.Transform(displacement, Matrix.CreateRotationZ(angle));

            particle.Direction = displacement;
            particle.Accelaration = 3.0f * particle.Direction;
            particle.Direction = displacement * 2.0f;
            particle.Accelaration = -particle.Direction;
            particleList.Add(particle);
        }

        private void UpdateParticles(GameTime gameTime)
        {
            float now = (float)gameTime.TotalGameTime.TotalMilliseconds;
            for (int i = particleList.Count - 1; i >= 0; i--)
            {
                ParticleData particle = particleList[i];
                float timeAlive = now - particle.BirthTime;

                if (timeAlive > particle.MaxAge)
                {
                    particleList.RemoveAt(i);
                }
                else
                {
                    float relAge = timeAlive / particle.MaxAge;
                    particle.Position = 0.5f * particle.Accelaration * relAge * relAge + particle.Direction * relAge + particle.OrginalPosition;

                    float invAge = 1.0f - relAge;
                    particle.ModColor = new Color(new Vector4(invAge, invAge, invAge, invAge));

                    Vector2 positionFromCenter = particle.Position - particle.OrginalPosition;
                    float distance = positionFromCenter.Length();
                    particle.Scaling = (50.0f + distance) / 200.0f;

                    particleList[i] = particle;
                }
            }
        }

        public Color[,] TextureTo2DArray(Texture2D texture)
        {
            Color[] colors1D = new Color[texture.Width * texture.Height];
            texture.GetData(colors1D);

            Color[,] colors2D = new Color[texture.Width, texture.Height];
            for (int x = 0; x < texture.Width; x++)
                for (int y = 0; y < texture.Height; y++)
                    colors2D[x, y] = colors1D[x + y * texture.Width];

            return colors2D;
        }

        protected override void Draw(GameTime gameTime)
        {
            GraphicsDevice.Clear(new Color(0.1f, 0.1f, 0.1f));

            if (menu)
            {
                spriteBatch.Begin(SpriteBlendMode.AlphaBlend);
                drawBlood(gameTime);
                drawMenu(gameTime);
                drawFog(gameTime);
                spriteBatch.End();
            }
            else if (stats)
            {
                spriteBatch.Begin(SpriteBlendMode.AlphaBlend);
                drawBlood(gameTime);
                drawStats(gameTime);
                drawFog(gameTime);
                spriteBatch.End();
            }
            else
            {
                OPACITY = Math.Abs(1 - ((rest - (float)gameTime.TotalGameTime.TotalMilliseconds) / 2500)) + 0.3f;

                spriteBatch.Begin(SpriteBlendMode.AlphaBlend);
                drawBg();
                drawBlood(gameTime);

                drawEnemies();
                drawCrates();
                drawTank();
                drawHutches();
                drawProjectiles();
                drawFence();
                drawSight();
                spriteBatch.End();

                spriteBatch.Begin(SpriteBlendMode.Additive, SpriteSortMode.Deferred, SaveStateMode.None);
                DrawExplosion();
                spriteBatch.End();

                spriteBatch.Begin(SpriteBlendMode.AlphaBlend);
                drawText(gameTime);
                drawFog(gameTime);

                drawScrolling(gameTime);
                spriteBatch.End();
            }

            base.Draw(gameTime);
        }

        void drawFog(GameTime g)
        {
            if (randomizer.NextDouble() > 0.999f)
            {
                spriteBatch.Draw(block, viewportRec, new Color(0.8f, 0.8f, 1.0f, 0.8f));
                soundBank.PlayCue("thunder");
            }

            float now = (float)g.TotalGameTime.Milliseconds;
            spriteBatch.Draw(fog, new Vector2(screenWidth - fogpos, screenHeight / 2), null, new Color(0.8f, 0.8f, 0.8f, OPACITY - 0.4f), 0, new Vector2(fog.Width / 2, fog.Height / 2), 7f, SpriteEffects.None, 0);

            //spriteBatch.Draw(fog, new Vector2(fogpos, screenHeight / 2), null, new Color(0.8f, 0.8f, 0.8f, OPACITY - 0.8f), 0, new Vector2(fog.Width / 2, fog.Height / 2), 7f, SpriteEffects.None, 0);
        }

        private void drawBg()
        {
            spriteBatch.Draw(backgroundTexture, viewportRec, new Color(0.5f, 0.5f, 0.5f, OPACITY));
            // spriteBatch.Draw(foregroundTexture, viewportRec, Color.White);

            if (displayBorder)
            {
                for (int i = 0; i < 4; i++)
                {
                    spriteBatch.Draw(block, border[i], new Color(1.0f, 0, 0, OPACITY));
                }
            }
        }

        void drawFence()
        {
            foreach (Fence f in fences)
            {

                spriteBatch.Draw(f.tex, f.pos, null, new Color(1, 1, 1, OPACITY), 0, new Vector2(f.tex.Width / 2, f.tex.Height / 2), f.scale, SpriteEffects.None, 0);
            }
        }


        void drawHutches()
        {
            foreach (Hutch h in hutches)
            {
                if (h.isAlive)
                {
                    spriteBatch.Draw(h.texture, h.position, null, new Color(0.5f, 0.5f, 0.5f, OPACITY), h.angle, new Vector2(h.texture.Width / 2, h.texture.Height / 2), h.scale, SpriteEffects.None, 0);
                }
            }
        }

        void drawMenu(GameTime g)
        {
            Texture2D tex = egen.bugtypes[1].tex;
            float now = (float)g.TotalGameTime.TotalMilliseconds - endtime;

            String warning = "N.B This is a work in progress, many elements are not finished properly at the moment!!";
            String p1instructions = "Player 1 Controls: Drive [ARROW KEYS], Shoot [RIGHT CTRL], Turret [N/M], Upgrades [NUMPAD 1,2,3]";
            String p2instructions = "Player 2 Controls: Drive [W/A/S/D], Shoot [LEFT CTRL], Turret [Q/E], Upgrades [1,2,3]";
            String credits = "Coding: Ben Selby, Sound Effects: Tareq + Owen, Textures: Owen";
            spriteBatch.DrawString(font, warning, new Vector2(screenWidth / 14, 0), Color.Red);
            spriteBatch.DrawString(font, credits, new Vector2(screenWidth / 14, screenHeight - 90), Color.Red);
            spriteBatch.DrawString(font, p1instructions, new Vector2(screenWidth / 14, screenHeight - 60), Color.White);
            spriteBatch.DrawString(font, p2instructions, new Vector2(screenWidth / 14, screenHeight - 40), Color.White);

            spriteBatch.Draw(tex, new Vector2(screenWidth - ((now * 20) / screenWidth) + 20, screenHeight - ((now * 10) / screenHeight) + 20), null, Color.White, MathHelper.ToRadians(270), new Vector2(tex.Width / 2, tex.Height / 2), (now / 600) / 10, SpriteEffects.None, 0);
            spriteBatch.Draw(title, new Vector2(screenWidth / 2, 150), null, Color.White, 0, new Vector2(title.Width / 2, title.Height / 2), 2f, SpriteEffects.None, 0);
            spriteBatch.Draw(pressenter, new Vector2(screenWidth * .17f, screenHeight - 400), Color.White);
            spriteBatch.Draw(solo, new Vector2(screenWidth * .3f, screenHeight - 300), Color.White);
            spriteBatch.Draw(coop, new Vector2(screenWidth * .5f, screenHeight - 300), Color.White);
            Vector2 pos = new Vector2(screenWidth * 0.3f, screenHeight - 250);
            if (NUM_PLAYERS == 2)
            {
                pos.X = screenWidth * 0.51f;
            }
            spriteBatch.Draw(underline, pos, Color.White);
        }

        void drawStats(GameTime g)
        {
            Texture2D tex = egen.bugtypes[2].tex;
            float now = (float)g.TotalGameTime.TotalMilliseconds - endtime;

            spriteBatch.Draw(tex, new Vector2(screenWidth - ((now * 20) / screenWidth) + 20, screenHeight - ((now * 10) / screenHeight) + 20), null, Color.White, MathHelper.ToRadians(270), new Vector2(tex.Width / 2, tex.Height / 2), (now / 600) / 10, SpriteEffects.None, 0);
            spriteBatch.DrawString(font, "Press [ESCAPE] to exit", new Vector2(screenWidth / 14, screenHeight - 60), Color.White);
            spriteBatch.Draw(gameover, new Vector2(screenWidth / 2, 150), null, Color.White, 0, new Vector2(gameover.Width / 2, gameover.Height / 2), 2f, SpriteEffects.None, 0);
            spriteBatch.Draw(kills, new Vector2(screenWidth * .42f, 230), Color.White);
            spriteBatch.DrawString(bigfont, Convert.ToString(players[0].score), new Vector2(screenWidth * .4f, screenHeight - 340), players[0].colour);
            if (NUM_PLAYERS == 2)
            {
                spriteBatch.DrawString(bigfont, Convert.ToString(players[1].score), new Vector2(screenWidth * .6f, screenHeight - 340), players[1].colour);
            }
            spriteBatch.Draw(levelstat, new Vector2(screenWidth * .4f, 450), Color.White);


            int l = currentlevel + 1;
            int ten = getTens(l);
            int unit = getUnits(l);

            //draw first
            if (ten != -1)
                spriteBatch.Draw(numbers[ten], new Vector2(screenWidth * 0.46f, screenHeight * 0.83f), null, Color.White, 0, new Vector2(numbers[ten].Width / 2, numbers[ten].Height / 2), 1.5f, SpriteEffects.None, 0);
            //draw last
            spriteBatch.Draw(numbers[unit], new Vector2(screenWidth * 0.49f, screenHeight * 0.83f), null, Color.White, 0, new Vector2(numbers[unit].Width / 2, numbers[unit].Height / 2), 1.5f, SpriteEffects.None, 0);

        }

        private void drawText(GameTime time)
        {
            float now = (float)time.TotalGameTime.TotalMilliseconds;


            Player player = players[0];
            Color def = player.colour;

            spriteBatch.DrawString(font, "Points: " + Convert.ToString(player.points), new Vector2(screenWidth - 150, 5), def);

            spriteBatch.DrawString(font, "Current Weapon Levels: Kinetic[" + player.getWeapon().level_kinetic + "] Power[" + player.getWeapon().level_power + "] Tactics[" + player.getWeapon().level_tactics + "]", new Vector2(screenWidth - 500, screenHeight - 30), def);
            spriteBatch.DrawString(font, "Total Score: " + player.score, new Vector2(screenWidth - 150, screenHeight - 55), def);
            spriteBatch.DrawString(font, "Current Level: " + Convert.ToString(currentlevel + 1), new Vector2(screenWidth - 150, 30), def);

            if (NUM_PLAYERS == 2)
            {
                player = players[1];
                def = player.colour;

                spriteBatch.DrawString(font, "Points: " + Convert.ToString(player.points), new Vector2(20, 5), def);

                spriteBatch.DrawString(font, "Current Weapon Levels: Kinetic[" + player.getWeapon().level_kinetic + "] Power[" + player.getWeapon().level_power + "] Tactics[" + player.getWeapon().level_tactics + "]", new Vector2(20, screenHeight - 30), def);
                spriteBatch.DrawString(font, "Total Score: " + player.score, new Vector2(20, screenHeight - 55), def);
                spriteBatch.DrawString(font, "Current Level: " + Convert.ToString(currentlevel + 1), new Vector2(20, 30), def);

            }
            Vector2 pos = new Vector2();
            pos.X = (screenWidth / 2);
            pos.Y = 20;
            //spriteBatch.Draw(title, pos, null, Color.White, 0, new Vector2(title.Width / 2, title.Height / 2), 0.5f, SpriteEffects.None, 0);


            int lives = 0;
            foreach (Hutch h in hutches)
            {
                if (h.isAlive)
                {
                    //spriteBatch.DrawString(font, Convert.ToString(h.lives), h.position, Color.Red);
                    lives += h.lives;
                    float i = 0;
                    float j = 10;
                    spriteBatch.DrawString(font, Convert.ToString(h.lives), h.position, new Color(1, 0, 0, OPACITY), 0, new Vector2(i, j), 3f, SpriteEffects.None, 0);
                }
            }

            //spriteBatch.DrawString(font, "Lives Left: " + Convert.ToString(lives), new Vector2(20, 30), Color.Black);
        }

        private void drawEnemies()
        {
            foreach (Enemy e in egen.enemies)
            {
                if (e != null && e.isAlive)
                {
                    int x = (int)e.texture.Width / 2;
                    int y = (int)e.texture.Height / 2;

                    SpriteEffects s;
                    if (e.angle < MathHelper.ToRadians(180))
                    {
                        s = SpriteEffects.FlipHorizontally;
                    }
                    else
                    {
                        s = SpriteEffects.None;
                    }


                    spriteBatch.Draw(e.texture, e.position, null, Color.White, e.angle, new Vector2(x, y), e.scale, s, 0);
                }
            }
        }

        private void drawProjectiles()
        {
            foreach (Player player in players)
            {
                foreach (Projectile p in player.projectile)
                {
                    if (p.isAlive)
                    {
                        int x = (int)p.texture.Width / 2;
                        int y = (int)p.texture.Height / 2;
                        spriteBatch.Draw(p.texture, p.position, null, p.colour, p.angle, new Vector2(x, y), p.scale, SpriteEffects.None, 1);
                    }
                }
            }
        }

        private void drawCrates()
        {
            foreach (Crate c in crates.element)
            {
                if (c.visible)
                {
                    spriteBatch.Draw(c.texture, c.position, null, new Color(1, 1, 1, OPACITY), c.angle, new Vector2(c.texture.Width / 2, c.texture.Height / 2), c.scale, SpriteEffects.None, 1);
                }
            }
        }

        private void drawSight()
        {
            foreach (Player p in players)
            {
                spriteBatch.Draw(sightTex, p.sight, null, new Color(1, 0, 0, OPACITY), 0, new Vector2(sightTex.Width / 2, sightTex.Height / 2), SCALE * 0.6f, SpriteEffects.None, 0);
            }
        }

        private void drawTank()
        {
            foreach (Player player in players)
            {
                int x = (int)player.texture.Width / 2;
                int y = (int)player.texture.Height / 2;



                //foreach (Vector2 smokePos in smoke.element)
                //    spriteBatch.Draw(smokeTexture, smokePos, null, new Color(1, 1, 1, OPACITY), 0, new Vector2(40, 35), SCALE * 0.4f, SpriteEffects.None, 1);

                spriteBatch.Draw(player.texture, player.position, null, new Color(player.colour, OPACITY), player.angle, new Vector2(x, y), player.scale, SpriteEffects.None, 0);


                x = (int)player.turret.texture.Width / 2;
                y = (int)player.turret.texture.Height / 2;

                spriteBatch.Draw(player.turret.texture, player.position, null, new Color(player.colour, OPACITY), player.turret.angle, new Vector2(x, y), player.scale, SpriteEffects.None, 0);
                //foreach (BloodSplat b in player.blood)
                //   spriteBatch.Draw(b.tex, b.location, null, Color.White, b.angle, new Vector2(b.tex.Width /2, b.tex.Height / 2), b.scale, SpriteEffects.None, 1);
            }
        }

        int getTens(int num)
        {
            if (num < 10)
            {
                return -1;
            }
            else
            {
                return Convert.ToInt32(num.ToString().Substring(0, 1));
            }
        }

        int getUnits(int num)
        {
            num = num % 10;
            if (num == 0)
            {
                return 0;
            }
            else
            {
                return num;
            }
        }


        void drawScrolling(GameTime g)
        {
            float now = (float)g.TotalGameTime.TotalMilliseconds;

            if (isPaused)
            {
                spriteBatch.Draw(paused, new Vector2(screenWidth * 0.5f, screenHeight * 0.5f), null, Color.White, 0, new Vector2(paused.Width / 2, paused.Height / 2), 1.5f, SpriteEffects.None, 0);
            }
            if (rest > 0)
            {
                Color c = new Color(new Vector4(1.0f, 1.0f, 1.0f, (rest - now) / 5000));
                //spriteBatch.Draw(resttex, new Vector2(screenWidth/2, screenHeight * 0.26f), null, c, 0, new Vector2(resttex.Width / 2, resttex.Height / 2), 1.5f, SpriteEffects.None, 0);
                spriteBatch.Draw(level, new Vector2(screenWidth * .47f, screenHeight * 0.7f), null, c, 0, new Vector2(level.Width / 2, level.Height / 2), 1.5f, SpriteEffects.None, 0);
                int l = currentlevel + 2;
                int ten = getTens(l);
                int unit = getUnits(l);

                //draw first
                if (ten != -1)
                    spriteBatch.Draw(numbers[ten], new Vector2(screenWidth * 0.56f, screenHeight * 0.7f), null, c, 0, new Vector2(numbers[ten].Width / 2, numbers[ten].Height / 2), 1.5f, SpriteEffects.None, 0);
                //draw last
                spriteBatch.Draw(numbers[unit], new Vector2(screenWidth * 0.59f, screenHeight * 0.7f), null, c, 0, new Vector2(numbers[unit].Width / 2, numbers[unit].Height / 2), 1.5f, SpriteEffects.None, 0);

            }
            Vector2 pos = new Vector2();
            foreach (Text t in scrolling)
            {
                if (t.isVisible)
                {
                    pos = new Vector2(screenWidth / 2, screenHeight / 2);
                    float scale = 1 / (((t.Deathtime - now) / t.age * 0.01f) * (screenHeight / 2));
                    Color c = new Color(new Vector4(1.0f, 1.0f, 1.0f, (1 / (2 * scale)) - 0.4f));
                    spriteBatch.Draw(t.texture, pos, null, c, 0, new Vector2(t.texture.Width / 2, t.texture.Height / 2), scale, SpriteEffects.None, 0);
                }
            }
            if (currentpickup != null)
            {

                pos.X = (screenWidth / 2);
                pos.Y = (screenHeight / 2);
                float scale = 1 / (((crateduration - now) / 5000f * 0.01f) * (screenHeight / 2));
                Color c = new Color(new Vector4(1.0f, 1.0f, 1.0f, (1 / (2 * scale)) - 0.4f));
                spriteBatch.Draw(currentpickup, pos, null, c, 0, new Vector2(currentpickup.Width / 2, currentpickup.Height / 2), 0.5f, SpriteEffects.None, 0);
            }


            int count = 0;

            foreach (Text t in players[0].upgrades)
            {
                if (t.isVisible)
                {

                    pos = new Vector2(screenWidth - 200, 300 + count);
                    spriteBatch.Draw(t.texture, pos, null, Color.White, 0, new Vector2(t.texture.Width / 2, t.texture.Height / 2), t.scale, SpriteEffects.None, 0);

                    count += 40;
                }
            }

            count = 0;

            if (NUM_PLAYERS == 2)
            {

                foreach (Text t in players[1].upgrades)
                {
                    if (t.isVisible)
                    {
                        pos = new Vector2(130, 300 + count);
                        spriteBatch.Draw(t.texture, pos, null, Color.White, 0, new Vector2(t.texture.Width / 2, t.texture.Height / 2), t.scale, SpriteEffects.None, 0);
                        count += 40;
                    }
                }
            }

        }

        private void DrawExplosion()
        {
            for (int i = 0; i < particleList.Count; i++)
            {
                ParticleData particle = particleList[i];
                spriteBatch.Draw(particle.tex, particle.Position, null, particle.ModColor, i, new Vector2(256, 256), particle.Scaling, SpriteEffects.None, 1);
            }
        }

        private void drawBlood(GameTime game)
        {
            float now = (float)game.TotalGameTime.TotalMilliseconds;
            foreach (Droplet b in bloodlist)
            {
                float x = (b.Deathtime - now) / b.age;
                Vector4 col = new Vector4(1.0f, 1.0f, 1.0f, x);
                spriteBatch.Draw(b.tex, b.Position, null, new Color(col), b.Angle, new Vector2(blood.Width / 2, blood.Height / 2), b.Scale, SpriteEffects.None, 1);
            }
        }

    }
}
