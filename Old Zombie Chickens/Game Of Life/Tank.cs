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
    public class Weapon

    {
        public Color colour;
        public int passthrough;
        public Texture2D texture;
        public float speed;
        public float scale;
        public Color[,] projectilecol;
        public int maxrounds;
        public String name;
        public float maxage;
        public String shootsnd;
        public String hitsnd;
        public int spread;
        public int dmg;

        public int level_power = 1;
        public int level_tactics = 1;
        public int level_kinetic = 1;

        public int[] cost = new int[] { 0, 10, 20, 40, 80, 160, 320, 640, 1000 };

        public bool incPower(){
            if (level_power >= 8){
                return false;
            }
            level_power++;
            switch (level_power){
            case 2:
                maxrounds = 3;
                break;
            case 3:
                scale = 0.4f * BirdSwatter.SCALE;
                break;
            case 4:
                maxrounds = 6;
                break;
            case 5:
                scale = 0.6f * BirdSwatter.SCALE;
                break;
            case 6:
                maxrounds = 9;
                break;
            case 7:
                scale = 0.9f * BirdSwatter.SCALE;
                break;
            case 8:
                maxrounds = 12;
                break;
            default:
                break;
            }
            return true;
        }

        public bool incKinetic()
        {
            if (level_kinetic >= 8)
            {
                return false;
            }
            level_kinetic++;
            switch (level_kinetic)
            {
                case 2:
                    speed = 7f;
                    break;
                case 3:
                    passthrough = 2;
                    break;
                case 4:
                    passthrough = 3;
                    break;
                case 5:
                    speed = 9f;
                    break;
                case 6:
                    passthrough = 4;
                    break;
                case 7:
                    speed = 12f;
                    break;
                case 8:
                    passthrough = 5;
                    break;
                default:
                    break;
            }
            return true;
        }

        public bool incTactics()
        {
            if (level_tactics >= 8)
            {
                return false;
            }
            level_tactics++;
            switch (level_tactics)
            {
                case 2:
                    spread = 3;
                    break;
                case 3:
                    dmg = 2;
                    break;
                case 4:
                    dmg = 3;
                    break;
                case 5:
                    spread = 5;
                    break;
                case 6:
                    dmg = 4;
                    break;
                case 7:
                    spread = 7;
                    break;
                case 8:
                    dmg = 5;
                    break;
                default:
                    break;
            }
            return true;
        }

        
        public Weapon(Texture2D tex, Color[,] cola, String shootsound, String hitsound)
        {
            texture = tex;
            speed = 6f;
            scale = 0.3f * BirdSwatter.SCALE;
            colour = Color.White;
            projectilecol = cola;
            passthrough = 0;
            maxrounds = 1;
            name = "Level 1 Cannon";
            maxage = 1500f;
            dmg = 1;
            shootsnd = shootsound;
            hitsnd = hitsound;
            spread = 1;
        }
    }

    public class Turret
    {
        public Vector2 position;
        public float angle;
        public Texture2D texture;

        public Turret(float a, Vector2 pos)
        {
            angle = a;
            position = pos;
        }
    }



    public class Projectile
    {
        public Vector2 position;
        public float angle;
        public Vector2 direction;
        public bool isAlive;
        public float birthtime;

        public Color colour;
        public int passthrough;
        public Texture2D texture;
        public float speed;
        public float scale;
        public Color[,] projectilecol;
        public float maxage;
        public bool isbomb;
        public String hitsnd;
        public int dmg;

        public Projectile(Weapon w)
        {
            isAlive = false;
            colour = w.colour;
            passthrough = w.passthrough;
            texture = w.texture;
            speed = w.speed;
            scale = w.scale * BirdSwatter.SCALE;
            projectilecol = w.projectilecol;
            maxage = w.maxage;
            hitsnd = w.hitsnd;
            dmg = w.dmg;
        }
    }

    /*public class BloodSplat
    {
        public Vector2 location;
        public float scale;
        public Texture2D tex;
        public int maxage;
        public float angle;

        public BloodSplat(Vector2 loc, float s, Texture2D t, int max, float a)
        {
            location = loc;
            scale = s;
            tex = t;
            maxage = max;
            angle = a;
        }

    }*/



    public class Player
    {
        public Weapon weapon;
        public Turret turret;
        public List<Projectile> projectile;
        public List<Text> upgrades;

        public Vector2 position;
        public float angle;
        public Vector2 direction;
        public float speed;
        //public bool isAlive;
        public Texture2D texture;
        public float scale;
        public Color[,] col;
        public List<Droplet> blood;
        public Texture2D bloodtex;
        public float maxspeed;
        public int ammo;
        public Vector2 sight;
        public Color colour;
        public int score;
        public int points;

        public void incmax()
        {
            if (maxspeed < 8 && weapon.speed > maxspeed)
            {
                maxspeed++;
            }
        }

        void stockProjectiles()
        {
            for (int i = 0; i < projectile.Count; i++)
            {
                projectile[i] = new Projectile(weapon);
            }
        }

        public bool incTactics()
        {
            bool res = weapon.incTactics();
            stockProjectiles();
            return res;
        }

        public bool incPower()
        {
            bool res = weapon.incPower();
            stockProjectiles();
            return res;
        }

        public bool incKinetic()
        {
            bool res = weapon.incKinetic();
            stockProjectiles();
            return res;
        }

        public Player(Vector2 pos, int maxrounds, Weapon w, Color c)
        {
            position = pos;
            angle = (float)new Random().NextDouble();
            scale = 0.8f * BirdSwatter.SCALE;
            direction = Vector2.Zero;
            speed = 0.2f;
            turret = new Turret(angle, pos);
            weapon = w;
            projectile = new List<Projectile>();
            colour = c;
            //blood = new List<BloodSplat>();
            //blood.Add(new BloodSplat(pos, 1f, bloodtex, 5, angle));
            maxspeed = 2;
            score = 0;
            points = 0;
            upgrades = new List<Text>();

            for (int i = 0; i < 200; i++)
            {
                projectile.Add(new Projectile(weapon));
            }
        }

        public void changeWeapon(Weapon w)
        {
            weapon = w;
        }

        public Weapon getWeapon()
        {
            return weapon;
        }

        float getAngle(int shell)
        {
            shell++;
            int half = (weapon.spread + 1) / 2;
            if (shell == half)
            {
                return turret.angle;
            }
            else if (shell > half)
            {
                return turret.angle + MathHelper.ToRadians(4 * (shell - half));
            }
            else
            {
                return turret.angle - MathHelper.ToRadians(4 * (half - shell));
            }
        }


        public bool Fire(GameTime g)
        {
            float now = (float) g.TotalGameTime.TotalMilliseconds;
            for (int i = 0; i < weapon.maxrounds; i = i + weapon.spread)
            {
                if ((int) now % 3 == 0)
                {
                    for (int j = 0; j < weapon.spread; j++)
                    {
                        int x = i + j;
                        if (projectile[x].isAlive == false)
                        {
                            projectile[x].position = turret.position;
                            projectile[x].angle = getAngle(j);
                            Vector2 up = new Vector2(0, -1);
                            Matrix rotMatrix = Matrix.CreateRotationZ(projectile[x].angle);
                            projectile[x].direction = Vector2.Transform(up, rotMatrix);
                            projectile[x].direction *= 2f;
                            projectile[x].position += (3 * projectile[i].direction);
                            projectile[x].birthtime = now;
                            projectile[x].isAlive = true;
                            projectile[x].passthrough = weapon.passthrough;
                            return true;
                        }
                    }
                }
               
            }
            return false;
        }
    }
        



    }
