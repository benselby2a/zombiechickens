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

    
    public class Hutch
    {
        public Vector2 position;
        public int lives;
        public bool isAlive;
        public Texture2D texture;
        public Color[,] col;
        public float scale;
        public float angle;

        public Hutch(Vector2 pos, int l, Texture2D t)
        {
            position = pos;
            angle = (float) new Random().NextDouble() * (float) MathHelper.ToRadians(360);
            lives = l;
            isAlive = true;
            texture = t;
            col = TextureTo2DArray(t);
            scale = 1f * BirdSwatter.SCALE;
            angle = 0;
        }

        public void loselife()
        {
            lives--;
            if (lives <= 0)
            {
                isAlive = false;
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


    }

    public struct ParticleData
    {
        public float BirthTime;
        public float MaxAge;
        public Vector2 OrginalPosition;
        public Vector2 Accelaration;
        public Vector2 Direction;
        public Vector2 Position;
        public float Scaling;
        public Color ModColor;
        public Texture2D tex;
    }

    public struct Droplet
    {
        public float Deathtime;
        public float Angle;
        public Vector2 Position;
        public float Scale;
        public Texture2D tex;
        public float age;
    }

    public class Fence
    {
        public Vector2 pos;
        public float scale;
        public Texture2D tex;

        public Fence(Vector2 p, float s, Texture2D t)
        {
            pos = p;
            scale = s;
            tex = t;
        }
    }

    public class Level
    {
        public int maxenemy;
        public float enemyspeed;
        public int currentenemy;
        public int kills;

        public Level(int n, float s)
        {
            maxenemy = n;
            enemyspeed = s;
            currentenemy = 0;
            kills = 0;
        }


        public void killEnemy()
        {
            if (maxenemy > 0)
            {
                //Console.WriteLine("killing enemy!");
                kills++;
            }
        }
    }
    public class Text
    {
        public bool isVisible;
        public Texture2D texture;
        public float scale;
        public float age;
        public float Deathtime;

        public Text(bool i, Texture2D t, float s)
        {
            isVisible = i;
            texture = t;
            scale = s;
        }
    }
}
