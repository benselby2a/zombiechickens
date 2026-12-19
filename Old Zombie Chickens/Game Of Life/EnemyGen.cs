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
    public  struct SpawnPoint
    {
        public  float angle;
        public Vector2 pos;
    }

    class Type
    {
        public Texture2D tex;
        public float scale;
        public Color[,] colour;
        public bool squash;
        public int lives;



        public Type(Texture2D t, float s, Color[,] col, bool sq, int l)
        {
            tex = t;
            scale = s * BirdSwatter.SCALE;
            colour = col;
            squash = sq;
            lives = l;
        }

    
    }



    class EnemyGen
    {
        public Enemy[] enemies;
        Random randomizer = new Random();
        public List<Type> bugtypes;
        int width;
        int height;
        public float speed;
        public List<String> deathsounds;
        
        public EnemyGen(int num, int w, int h){
            enemies = new Enemy[num];
            bugtypes = new List<Type>();
            width = w - 50;
            height = h;
            speed = 0.5f;
        }

        public String hitEnemy(int i ,int dmg)
        {
            enemies[i].lives -= dmg;
            if (enemies[i].lives <= 0)
            {
                String x = killEnemy(i);
                return x;
            }
            else
            {
                return null;
            }
        }

        public void setupEnemies(int num, float s)
        {

            Enemy[] temp = new Enemy[num];
            if (num >= enemies.Length)
            {
                enemies.CopyTo(temp, 0);
            }
            enemies = temp;
            speed = s;

            /*for (int i = 0; i < enemies.Length; i++)
            {
                if (enemies[i] == null || enemies[i].isAlive == false)
                {
                    spawnEnemy(i);
                }
            }*/
        }

        public void spawnBoss()
        {

            for (int i = 0; i < enemies.Length; i++)
            {
                if (enemies[i] == null || enemies[i].isAlive == false)
                {
                    spawnBoss(i);
                    return;
                }
            }
        }

        public void spawnOne()
        {

            for (int i = 0; i < enemies.Length; i++)
            {
                if (enemies[i] == null || enemies[i].isAlive == false)
                {
                    spawnEnemy(i);
                    return;
                }
            }
        }

        public void AddSound(String file){
            if (deathsounds == null){
                deathsounds = new List<string>();
            }
            deathsounds.Add(file);
        }


        public String getSound()
        {
            return deathsounds[randomizer.Next(deathsounds.Count)];
        }

        public void addType(Texture2D tex, float sca, Color[,] col, bool sq, int l){
            bugtypes.Add(new Type(tex, sca, col, sq, l));
        }

        public void killAll()
        {
            foreach (Enemy e in enemies)
            {
                if (e != null)
                {
                    e.isAlive = false;
                }
            }
        }

        public int numberAlive()
        {
            int i = 0;
            foreach (Enemy e in enemies)
            {
                if (e != null && e.isAlive)
                    i++;
            }
            return i;
        }

        private Type generateType()
        {
            int val = randomizer.Next(100);
            if (val > 95)
            {
                return bugtypes[2];
            }
            else if (val > 85)
            {
                return bugtypes[1];
            }
            else
            {
                return bugtypes[0];
            }
        }

        private Type getType(int i)
        {
            return bugtypes[i];
        }

        private Type getBoss()
        {
            return bugtypes[bugtypes.Count - 1];
        }

        private SpawnPoint getSpawn()
        {
            SpawnPoint p = new SpawnPoint();
            float number = (float) randomizer.NextDouble();
            float angle = 100;
            Vector2 spawn =  new Vector2(5 , 5);
            if (number <= 0.25)
            {
                spawn = new Vector2(width - 25, 5);
                angle = 200 + 15;
            }
            else if (number > .25 && number <= .5)
            {
                spawn = new Vector2(width - 25, height - 25);
                angle = 270 + 15;
            }
            else if (number > .5 && number <= .75)
            {
                spawn = new Vector2(5, height - 25);
                angle = 30;
            }
            angle = MathHelper.ToRadians(angle) + MathHelper.ToRadians(randomizer.Next(40));
            spawn.X += randomizer.Next(30) - 5;
            spawn.Y += randomizer.Next(30) - 5;
            p.angle = angle;
            p.pos = spawn;
            return p;
        }

        public String killEnemy(int i)
        {
            enemies[i].isAlive = false;
            return enemies[i].deathNoise;
        }

        public void spawnEnemy(int i)
        {
            SpawnPoint p = getSpawn();
            Enemy e = new Enemy(p.pos, generateType(), p.angle, getSpeed(), getSound());
            enemies[i] = e;
            return;
        }

        public void spawnBoss(int i)
        {
            SpawnPoint p = getSpawn();
            Enemy e = new Enemy(p.pos, getBoss(), p.angle, getSpeed(), getSound());
            enemies[i] = e;
            return;
        }

        private float getSpeed()
        {
            return (float)(randomizer.NextDouble() * speed + 0.1f);
        }

   }

    class Enemy
    {
        public String deathNoise;
        public bool squashable;

        public Vector2 position;
        public float angle;
        public Vector2 direction;
        public float speed;
        public bool isAlive;
        public Texture2D texture;
        public float scale;
        public Color[,] col;
        public int lives;

        public Enemy(Vector2 pos, Type t, float ang, float s, String so) {
            position = pos;
            angle = ang;
            direction = Vector2.Zero;
            speed = s;
            isAlive = true;
            //type = t;
            texture = t.tex;
            scale = t.scale;
            col = t.colour;
            deathNoise = so;
            squashable = t.squash;
            lives = t.lives;
        }
    }
}
