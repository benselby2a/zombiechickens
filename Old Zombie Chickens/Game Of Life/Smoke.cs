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
    class CrateGenerator
    {
        public List<Crate> element;
        
        public CrateGenerator()
        {
            element = new List<Crate>();
        }

        public void addCrate(Texture2D tex, String name, int i, Texture2D te)
        {
            Crate c = new Crate(new Vector2(0, 0), tex, name, i, te);
            element.Add(c);
        }

        public void displayCrate(Vector2 pos, int id)
        {
            for (int i = 0; i < element.Count; i++)
            {
                if (element[i].id == id)
                {
                    element[i].position = pos;
                    element[i].visible = true;
                    return;
                }
            }
        }

        public bool dropCrate(Vector2 pos, int prob)
        {
            Random r = new Random();
            int x = r.Next(100);
            int type = r.Next(element.Count);
            if (x >  100 - prob)
            {
                Console.WriteLine("dropped crate at " + pos);
                displayCrate(pos, type); //note change to type
                return true;
            }
            return false;
        }


        public void removeCrate(int id)
        {
            element[id].visible = false;
        }
    }

    class Crate
    {
        public Vector2 position;
        public float scale;
        public float angle;
        public Texture2D texture;
        public String name;
        public Color[,] col;
        public bool visible;
        public int id;
        public Texture2D text;

        public Crate(Vector2 p, Texture2D t, String n, int i, Texture2D te)
        {
            position = p;
            scale = 0.2f * BirdSwatter.SCALE;
            angle = new Random().Next() * 6;
            texture = t;
            name = n;
            visible = false;
            col = TextureTo2DArray(texture);
            id = i;
            text = te;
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



    
}

